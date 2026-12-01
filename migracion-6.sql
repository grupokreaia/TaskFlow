-- TaskFlow · migración 6: foto de perfil, usuarios activos/inactivos y notificaciones
-- Requisito: haber ejecutado antes migracion-4.sql y migracion-5.sql.
-- Se puede ejecutar más de una vez sin problema.

-- 1) Estado activo/inactivo y foto de perfil ---------------------------------
alter table profiles add column if not exists active boolean not null default true;
alter table profiles add column if not exists avatar_url text;

-- Un usuario inactivo deja de ser "miembro": no lee ni escribe nada (ni siquiera su propio perfil)
create or replace function is_member() returns boolean
language sql security definer stable set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and active) $$;

create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and active) $$;

-- Un administrador nunca puede quedar inactivo
create or replace function guard_profile() returns trigger
language plpgsql as $$
begin
  if new.role = 'admin' and new.active is not true then
    raise exception 'No se puede desactivar a un administrador';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on profiles;
create trigger profiles_guard before insert or update on profiles
  for each row execute function guard_profile();

-- 2) Foto de perfil -----------------------------------------------------------
-- Bucket público de lectura; cada persona solo escribe dentro de su propia carpeta (su id)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());

-- Cada persona solo puede cambiar SU foto (no puede tocar su rol ni su estado)
create or replace function set_my_avatar(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member() then raise exception 'No autorizado'; end if;
  if p_url is not null and position('/storage/v1/object/public/avatars/' || auth.uid()::text || '/' in p_url) = 0 then
    raise exception 'Dirección de foto no válida';
  end if;
  update profiles set avatar_url = p_url where id = auth.uid();
end $$;
revoke all on function set_my_avatar(text) from public, anon;
grant execute on function set_my_avatar(text) to authenticated;

-- 3) Notificaciones -----------------------------------------------------------
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  kind text not null check (kind in ('urgent','due_soon')),
  title text not null,
  body text not null default '',
  dedupe text unique,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

alter table notifications enable row level security;
drop policy if exists notifications_read on notifications;
create policy notifications_read on notifications for select to authenticated
  using (user_id = auth.uid() and is_member());

-- Marcar como leídas (solo las propias)
create or replace function mark_notifications_read() returns void
language sql security definer set search_path = public as
$$ update notifications set read_at = now() where user_id = auth.uid() and read_at is null $$;
revoke all on function mark_notifications_read() from public, anon;
grant execute on function mark_notifications_read() to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table notifications;
  end if;
end $$;

-- Aviso cuando una tarea pasa a urgente (P1): por escalado automático, al crearla o al cambiar su prioridad
create or replace function notify_task_urgent() returns trigger
language plpgsql security definer set search_path = public as $$
declare pasa boolean;
begin
  if new.priority <> 1 or new.status not in ('todo','doing') then return new; end if;
  if tg_op = 'INSERT' then
    pasa := true;
  else
    pasa := old.priority is distinct from 1;
  end if;
  if pasa then
    insert into notifications (user_id, task_id, kind, title, body)
    values (new.owner, new.id, 'urgent', 'Tarea urgente (P1)',
      case when new.escalated
        then '«' || new.title || '» pasó a urgente: vence en menos de 5 horas.'
        else '«' || new.title || '» es urgente (P1).' end);
  end if;
  return new;
end $$;
drop trigger if exists tasks_notify_urgent on tasks;
create trigger tasks_notify_urgent after insert or update on tasks
  for each row execute function notify_task_urgent();

-- 4) Revisión automática cada 5 minutos (en el servidor, aunque nadie tenga la app abierta)
--    · P2 con menos de 5 h para vencer -> P1 (el trigger de arriba avisa)
--    · Aviso "por vencer" 3 h antes del vencimiento (una sola vez por tarea)
--    · Limpia notificaciones de más de 60 días
create or replace function taskflow_tick() returns void
language plpgsql security definer set search_path = public as $$
begin
  update tasks set priority = 1, escalated = true
   where priority = 2 and not escalated and due_at is not null
     and due_at <= now() + interval '5 hours' and status in ('todo','doing');

  insert into notifications (user_id, task_id, kind, title, body, dedupe)
  select t.owner, t.id, 'due_soon', 'Tarea por vencer',
         case when t.due_at <= now() then '«' || t.title || '» ya venció.'
              else '«' || t.title || '» vence en menos de 3 horas.' end,
         'due_soon:' || t.id || ':' || extract(epoch from t.due_at)::bigint
    from tasks t join profiles p on p.id = t.owner and p.active
   where t.due_at is not null and t.status in ('todo','doing')
     and t.due_at <= now() + interval '3 hours' and t.due_at > now() - interval '1 day'
  on conflict (dedupe) do nothing;

  delete from notifications where created_at < now() - interval '60 days';
end $$;
revoke all on function taskflow_tick() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname in ('taskflow-escalate', 'taskflow-tick');
select cron.schedule('taskflow-tick', '*/5 * * * *', 'select public.taskflow_tick()');
