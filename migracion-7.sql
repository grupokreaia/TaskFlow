-- TaskFlow · migración 7: contraseña temporal, avisos con la app cerrada (push) y anti-pausa
-- Requisito: haber ejecutado antes migracion-6.sql. Se puede ejecutar más de una vez.

-- 1) Contraseña temporal ------------------------------------------------------
alter table profiles add column if not exists must_change_password boolean not null default false;

-- Al restablecer la contraseña de otra persona, queda marcada para cambiarla al entrar
create or replace function admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not is_admin() then raise exception 'No autorizado'; end if;
  if length(new_password) < 6 then raise exception 'La contraseña debe tener 6 o más caracteres'; end if;
  update auth.users set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now() where id = target;
  if target <> auth.uid() then
    update public.profiles set must_change_password = true where id = target;
  end if;
end $$;

-- La persona confirma que ya eligió su propia contraseña
create or replace function password_changed() returns void
language sql security definer set search_path = public as
$$ update profiles set must_change_password = false where id = auth.uid() $$;
revoke all on function password_changed() from public, anon;
grant execute on function password_changed() to authenticated;

-- 2) Configuración interna y dispositivos para avisos push -------------------
-- app_settings no tiene políticas: ningún usuario de la app puede leerla (solo funciones del servidor)
create table if not exists app_settings (key text primary key, value text not null);
alter table app_settings enable row level security;

create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);
alter table push_subscriptions enable row level security;   -- sin políticas: solo mediante las funciones de abajo

create or replace function push_public_key() returns text
language sql security definer stable set search_path = public as
$$ select value from app_settings where key = 'vapid_public' and is_member() $$;
revoke all on function push_public_key() from public, anon;
grant execute on function push_public_key() to authenticated;

create or replace function save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member() then raise exception 'No autorizado'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke all on function save_push_subscription(text, text, text) from public, anon;
grant execute on function save_push_subscription(text, text, text) to authenticated;

create or replace function remove_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = public as
$$ delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid() $$;
revoke all on function remove_push_subscription(text) from public, anon;
grant execute on function remove_push_subscription(text) to authenticated;

-- 3) Cada notificación nueva dispara el envío del push (función Edge "send-push") ----
create extension if not exists pg_net with schema extensions;

create or replace function push_on_notification() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text; s text;
begin
  select value into u from app_settings where key = 'push_url';
  select value into s from app_settings where key = 'push_secret';
  if u is null or s is null then return new; end if;
  perform net.http_post(
    url := u,
    body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s)
  );
  return new;
exception when others then
  return new;   -- un fallo del push nunca debe impedir crear la notificación
end $$;
drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications
  for each row execute function push_on_notification();

-- 4) Evitar la pausa del proyecto (plan gratuito: 1 semana sin actividad) ------
insert into app_settings (key, value) values
  ('supabase_url', 'https://xlxlvodttebgjkskkkti.supabase.co'),
  ('anon_key', 'sb_publishable_cVkWbrGXdP0BxiuGWHBpeg_L0jlT_mt')
on conflict (key) do update set value = excluded.value;

create or replace function taskflow_keepalive() returns void
language plpgsql security definer set search_path = public as $$
declare u text; k text;
begin
  select value into u from app_settings where key = 'supabase_url';
  select value into k from app_settings where key = 'anon_key';
  if u is null or k is null then return; end if;
  perform net.http_get(url := u || '/rest/v1/areas?select=id&limit=1', headers := jsonb_build_object('apikey', k));
exception when others then
  null;
end $$;
revoke all on function taskflow_keepalive() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'taskflow-keepalive';
select cron.schedule('taskflow-keepalive', '0 */12 * * *', 'select public.taskflow_keepalive()');
