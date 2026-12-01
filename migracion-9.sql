-- TaskFlow · migración 9: acceso con DNI, cargo y datos personales del colaborador
-- Requisito: haber ejecutado antes migracion-6.sql, migracion-7.sql y migracion-8.sql.
-- Se puede ejecutar más de una vez sin problema. No borra ni cambia usuarios, tareas ni contraseñas.
--
-- Qué crea (nombres exactos, para que Krea Control pueda leerlos):
--   profiles.cargo text (máx. 80)                 -> lo lee todo usuario autenticado (igual que el nombre)
--   profiles.is_master boolean                    -> Administrador Maestro (único; hoy el usuario "admin")
--   profile_private(user_id, dni, updated_at, updated_by)
--       DNI de 8 dígitos, único. NO está en profiles. RLS de lectura: la propia persona, el administrador
--       y quien pase ctl_can_access(). Nadie escribe directo: solo la función set_person.
--   set_person(p_user uuid, p_dni text, p_cargo text) -> solo administrador. Valida DNI (8 dígitos, único) y cargo.
--   admin_sign_out_user(target uuid) -> solo administrador: cierra todas las sesiones de una persona.
--   login_email(p_id text) -> pública. Devuelve el correo de acceso para un DNI; si no hay coincidencia,
--       devuelve un correo inexistente. Transición: acepta el usuario anterior solo si esa persona aún no tiene DNI.
--   profile_ctl_ok() -> ayuda interna: true si ctl_can_access() existe y lo permite (si Control no está instalado, false).

-- 1) Cargo ---------------------------------------------------------------------
alter table profiles add column if not exists cargo text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_cargo_len') then
    alter table profiles add constraint profiles_cargo_len
      check (cargo is null or char_length(cargo) between 1 and 80);
  end if;
end $$;

-- 1b) Administrador Maestro (el dueño de la app) -----------------------------------------
--     Solo puede existir UNO. Es el administrador actual (usuario "admin"). La app no puede
--     crear, quitar ni cambiar esta marca; solo se cambia desde el SQL Editor de Supabase.
alter table profiles add column if not exists is_master boolean not null default false;
create unique index if not exists profiles_one_master on profiles ((true)) where is_master;
update profiles set is_master = true
 where username = 'admin' and role = 'admin'
   and not exists (select 1 from profiles where is_master);

create or replace function public.guard_master_flag() returns trigger
language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;   -- SQL Editor / servidor
  if tg_op = 'INSERT' then
    if new.is_master then raise exception 'No se puede crear otro Administrador Maestro'; end if;
  else
    if new.is_master is distinct from old.is_master then
      raise exception 'La marca de Administrador Maestro no se puede cambiar desde la app';
    end if;
    if old.is_master and new.role <> 'admin' then
      raise exception 'El Administrador Maestro siempre es administrador';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_master_flag on public.profiles;
create trigger profiles_master_flag before insert or update on public.profiles
  for each row execute function public.guard_master_flag();

-- Solo el Administrador Maestro puede modificar su propia fila (nombre, cargo, área, color…) y nadie puede eliminarla
create or replace function public.guard_master_row() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and old.is_master then
    if tg_op = 'DELETE' then raise exception 'El Administrador Maestro no se puede eliminar'; end if;
    if auth.uid() is distinct from old.id then
      raise exception 'Solo el Administrador Maestro puede modificar sus propios datos';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists profiles_master_row on public.profiles;
create trigger profiles_master_row before update or delete on public.profiles
  for each row execute function public.guard_master_row();

-- Restablecer contraseña: igual que en la migración 7, pero nadie puede restablecer la del Maestro salvo él mismo
create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not is_admin() then raise exception 'No autorizado'; end if;
  if exists (select 1 from public.profiles where id = target and is_master) and target <> auth.uid() then
    raise exception 'Solo el Administrador Maestro puede modificar sus propios datos';
  end if;
  if length(new_password) < 6 then raise exception 'La contraseña debe tener 6 o más caracteres'; end if;
  update auth.users set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now() where id = target;
  if target <> auth.uid() then
    update public.profiles set must_change_password = true where id = target;
  end if;
end $$;
revoke all on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;

-- 1c) Cerrar todas las sesiones de una persona (solo administrador) ---------------------------
--     Borra sus sesiones y tokens de renovación: en cada dispositivo tendrá que volver a ingresar.
--     (El "pase" que ya tiene un dispositivo puede seguir válido hasta ~1 hora; al renovarse, lo rechaza.)
--     Solo el Administrador Maestro puede cerrar las sesiones del Administrador Maestro.
create or replace function public.admin_sign_out_user(target uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if exists (select 1 from public.profiles where id = target and is_master)
     and not exists (select 1 from public.profiles where id = auth.uid() and is_master) then
    raise exception 'Solo el Administrador Maestro puede cerrar las sesiones del Administrador Maestro';
  end if;
  if to_regclass('auth.sessions') is not null then
    delete from auth.sessions where user_id = target;
  end if;
  if to_regclass('auth.refresh_tokens') is not null then
    delete from auth.refresh_tokens where user_id = target::text;
  end if;
end $$;
revoke all on function public.admin_sign_out_user(uuid) from public, anon;
grant execute on function public.admin_sign_out_user(uuid) to authenticated;

-- 2) ¿Pasa la regla de Krea Control? (si Control aún no está instalado, es falso) ----------
create or replace function public.profile_ctl_ok()
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v boolean := false;
begin
  if to_regproc('public.ctl_can_access') is null then return false; end if;
  begin
    execute 'select public.ctl_can_access()' into v;
  exception when others then
    v := false;
  end;
  return coalesce(v, false);
end $$;
revoke all on function public.profile_ctl_ok() from public, anon;
grant execute on function public.profile_ctl_ok() to authenticated;

-- 3) Datos privados: el DNI vive aquí, no en profiles -------------------------------------
create table if not exists public.profile_private (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  dni        text unique check (dni ~ '^[0-9]{8}$'),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.profile_private enable row level security;
revoke all on public.profile_private from public, anon, authenticated;
grant select on public.profile_private to authenticated;

drop policy if exists profile_private_read on public.profile_private;
create policy profile_private_read on public.profile_private for select to authenticated
  using ((user_id = auth.uid() and public.is_member()) or public.is_admin() or public.profile_ctl_ok());
-- No hay políticas de insert/update/delete: solo set_person (SECURITY DEFINER) puede escribir.

-- 4) Guardar DNI y cargo (solo administrador) -------------------------------------------
create or replace function public.set_person(p_user uuid, p_dni text, p_cargo text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_dni text := btrim(coalesce(p_dni, ''));
        v_cargo text := btrim(coalesce(p_cargo, ''));
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if exists (select 1 from public.profiles where id = p_user and is_master) and p_user <> auth.uid() then
    raise exception 'Solo el Administrador Maestro puede modificar sus propios datos';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Usuario no encontrado';
  end if;
  if v_dni !~ '^[0-9]{8}$' then raise exception 'El DNI debe tener exactamente 8 dígitos'; end if;
  if v_cargo = '' then raise exception 'El cargo es obligatorio'; end if;
  if char_length(v_cargo) > 80 then raise exception 'El cargo no puede superar los 80 caracteres'; end if;
  if exists (select 1 from public.profile_private where dni = v_dni and user_id <> p_user) then
    raise exception 'Ese DNI ya está registrado por otra persona';
  end if;
  begin
    insert into public.profile_private (user_id, dni, updated_at, updated_by)
    values (p_user, v_dni, now(), auth.uid())
    on conflict (user_id) do update
      set dni = excluded.dni, updated_at = now(), updated_by = auth.uid();
  exception when unique_violation then
    raise exception 'Ese DNI ya está registrado por otra persona';
  end;
  update public.profiles set cargo = v_cargo where id = p_user;
end $$;
revoke all on function public.set_person(uuid, text, text) from public, anon;
grant execute on function public.set_person(uuid, text, text) to authenticated;

-- 5) Correo de acceso a partir del DNI (pública, la usa la pantalla de inicio de sesión) --------
--    · DNI registrado (8 dígitos)  -> el correo de acceso de esa persona (el de auth.users, sin cambios)
--    · Usuario anterior (transición) -> su correo, SOLO si esa persona todavía no tiene DNI
--    · Cualquier otra cosa            -> un correo inexistente con la misma forma, para no revelar qué DNI existen
create or replace function public.login_email(p_id text)
returns text
language plpgsql stable security definer set search_path = public, auth as $$
declare v text := lower(btrim(coalesce(p_id, '')));
        r text;
begin
  if char_length(v) > 64 then v := left(v, 64); end if;
  if v ~ '^[0-9]{8}$' then
    select u.email into r
      from public.profile_private pp join auth.users u on u.id = pp.user_id
     where pp.dni = v;
  elsif v <> '' then
    select u.email into r
      from public.profiles p join auth.users u on u.id = p.id
     where p.username = v
       and not exists (select 1 from public.profile_private pp where pp.user_id = p.id and pp.dni is not null);
  end if;
  return coalesce(r, 'x' || substr(md5('tf-login:' || v), 1, 12) || '@taskflow.app');
end $$;
revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;
