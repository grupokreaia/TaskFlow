-- TaskFlow · migración 5: tiempo trabajado por tarea
-- 1) Agrega la columna work_seconds (segundos entre Iniciar y Completar/Bloquear)
-- 2) El servidor registra las horas de inicio, fin y bloqueo con su propio reloj (el cliente ya no las controla)
--    y calcula el tiempo trabajado en el instante en que la tarea se termina o se bloquea
-- 3) Calcula el tiempo de las tareas que ya estaban terminadas o bloqueadas

alter table tasks add column if not exists work_seconds int;

create or replace function enforce_task_start() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'todo' then raise exception 'Las tareas nuevas deben crearse en Por Hacer'; end if;
    if auth.uid() is not null then
      new.started_at := null; new.done_at := null; new.blocked_at := null; new.work_seconds := null;
    end if;
  elsif auth.uid() is not null then
    if new.status is distinct from old.status then
      if not ((old.status = 'todo' and new.status = 'doing')
           or (old.status = 'doing' and new.status in ('done','blocked'))) then
        raise exception 'Cambio de estado no permitido';
      end if;
      if auth.uid() is distinct from new.owner then
        raise exception 'Solo el colaborador asignado puede iniciar, completar o bloquear su tarea';
      end if;
      if new.status = 'doing' then
        new.started_at := now();
      else
        if new.status = 'done' then new.done_at := now(); else new.blocked_at := now(); end if;
        new.work_seconds := greatest(0, floor(extract(epoch from (now() - old.started_at))))::int;
      end if;
    else
      -- sin cambio de estado: nadie puede alterar fechas ni el tiempo registrado
      new.started_at := old.started_at;
      new.done_at := old.done_at;
      new.blocked_at := old.blocked_at;
      new.work_seconds := old.work_seconds;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tasks_enforce_start on tasks;
create trigger tasks_enforce_start before insert or update on tasks
  for each row execute function enforce_task_start();

-- Tareas anteriores a esta migración
update tasks
set work_seconds = greatest(0, floor(extract(epoch from (coalesce(done_at, blocked_at) - started_at))))::int
where status in ('done','blocked') and started_at is not null and work_seconds is null;
