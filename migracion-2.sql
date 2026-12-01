-- TaskFlow · migración 2: áreas, prioridades, vencimiento y gestión de contraseñas
create extension if not exists pgcrypto with schema extensions;

create table areas (
  id uuid primary key default gen_random_uuid(),
  name text unique not null
);
alter table profiles add column area_id uuid references areas(id) on delete set null;

alter table tasks
  add column priority int not null default 3 check (priority between 1 and 4),
  add column due_at timestamptz,
  add column escalated boolean not null default false;

alter table areas enable row level security;
create policy areas_read on areas for select to authenticated using (is_member());
create policy areas_admin on areas for all to authenticated using (is_admin()) with check (is_admin());
alter publication supabase_realtime add table areas;

-- Solo el administrador puede restablecer contraseñas y eliminar usuarios
create function admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not is_admin() then raise exception 'No autorizado'; end if;
  if length(new_password) < 6 then raise exception 'La contraseña debe tener 6 o más caracteres'; end if;
  update auth.users set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now() where id = target;
end $$;

create function admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'No autorizado'; end if;
  if target = auth.uid() then raise exception 'No puedes eliminarte a ti mismo'; end if;
  delete from auth.users where id = target;
end $$;

revoke all on function admin_set_password(uuid, text) from public, anon;
revoke all on function admin_delete_user(uuid) from public, anon;
grant execute on function admin_set_password(uuid, text) to authenticated;
grant execute on function admin_delete_user(uuid) to authenticated;
