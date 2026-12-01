-- TaskFlow · migración 4
-- 1) Solo el colaborador dueño de la tarea puede Iniciar, Completar o Bloquear
-- 2) Escalado automático a P1 cuando faltan 5 horas para vencer (corre en el servidor cada 10 min)

create or replace function enforce_task_start() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'todo' then raise exception 'Las tareas nuevas deben crearse en Por Hacer'; end if;
  elsif new.status is distinct from old.status and auth.uid() is not null then
    if not ((old.status = 'todo' and new.status = 'doing')
         or (old.status = 'doing' and new.status in ('done','blocked'))) then
      raise exception 'Cambio de estado no permitido';
    end if;
    if auth.uid() is distinct from new.owner then
      raise exception 'Solo el colaborador asignado puede iniciar, completar o bloquear su tarea';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tasks_enforce_start on tasks;
create trigger tasks_enforce_start before insert or update on tasks
  for each row execute function enforce_task_start();

-- Escalado a P1 (5 horas antes del vencimiento)
create or replace function escalate_due_tasks() returns void
language sql security definer set search_path = public as $$
  update tasks set priority = 1, escalated = true
  where priority = 2 and not escalated and due_at is not null
    and due_at <= now() + interval '5 hours' and status in ('todo','doing');
$$;
revoke all on function escalate_due_tasks() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('taskflow-escalate') where exists (select 1 from cron.job where jobname = 'taskflow-escalate');
select cron.schedule('taskflow-escalate', '*/10 * * * *', 'select public.escalate_due_tasks()');
