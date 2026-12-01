-- TaskFlow · migración 8: botón «Continuar» (retomar tareas pausadas)
-- Requisito: haber ejecutado antes migracion-5.sql, migracion-6.sql y migracion-7.sql.
-- Se puede ejecutar más de una vez sin problema. No borra ni cambia tus tareas.
--
-- Qué hace:
--  · «Bloqueado» pasa a llamarse «Pausado» en la app (internamente el estado sigue siendo 'blocked').
--  · El dueño de una tarea Pausada puede pulsar «Continuar»: vuelve a «En Proceso» y el servidor
--    registra la fecha y hora de continuación con su propio reloj.
--  · Se guarda el historial de tramos de trabajo (work_log): cada tramo con su inicio, su fin y, si
--    terminó en pausa, el motivo. Con eso el detalle muestra Inicio, Pausado, Continuado y Terminado
--    en orden, y las horas trabajadas descuentan el tiempo que la tarea estuvo pausada.
--  · work_seconds pasa a ser la suma de todos los tramos (antes era un solo tramo).

alter table tasks add column if not exists resumed_at timestamptz;
alter table tasks add column if not exists work_log jsonb not null default '[]'::jsonb;

create or replace function enforce_task_start() returns trigger
language plpgsql security definer set search_path = public as $$
declare seg_s timestamptz; sec int;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'todo' then raise exception 'Las tareas nuevas deben crearse en Por Hacer'; end if;
    if auth.uid() is not null then
      new.started_at := null; new.done_at := null; new.blocked_at := null; new.resumed_at := null;
      new.work_seconds := null; new.work_log := '[]'::jsonb;
    end if;
  elsif auth.uid() is not null then
    if new.status is distinct from old.status then
      if not ((old.status = 'todo' and new.status = 'doing')
           or (old.status = 'doing' and new.status in ('done','blocked'))
           or (old.status = 'blocked' and new.status = 'doing')) then
        raise exception 'Cambio de estado no permitido';
      end if;
      if auth.uid() is distinct from new.owner then
        raise exception 'Solo el colaborador asignado puede iniciar, completar, pausar o continuar su tarea';
      end if;
      new.created_at := old.created_at;

      if old.status = 'todo' then
        -- Iniciar
        new.started_at := now(); new.resumed_at := null; new.done_at := null; new.blocked_at := null;
        new.work_seconds := null; new.work_log := '[]'::jsonb;

      elsif old.status = 'blocked' then
        -- Continuar una tarea pausada
        new.resumed_at := now();
        new.started_at := old.started_at; new.done_at := null; new.blocked_at := old.blocked_at;
        new.work_seconds := old.work_seconds; new.work_log := old.work_log;
        new.block_reason := old.block_reason;

      else
        -- Completar o Pausar: se cierra el tramo de trabajo actual
        seg_s := coalesce(old.resumed_at, old.started_at);
        new.started_at := old.started_at; new.resumed_at := old.resumed_at;
        if new.status = 'done' then
          new.done_at := now(); new.blocked_at := old.blocked_at;
        else
          new.blocked_at := now(); new.done_at := null;
        end if;
        sec := greatest(0, floor(extract(epoch from (now() - seg_s))))::int;
        new.work_seconds := coalesce(old.work_seconds, 0) + sec;
        new.work_log := coalesce(old.work_log, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
          's', seg_s, 'e', now(),
          'k', case when new.status = 'done' then 'done' else 'pause' end,
          'r', case when new.status = 'blocked' then new.block_reason else null end));
      end if;
    else
      -- sin cambio de estado: nadie puede alterar fechas, tiempos ni el historial
      new.started_at := old.started_at; new.done_at := old.done_at; new.blocked_at := old.blocked_at;
      new.resumed_at := old.resumed_at; new.work_seconds := old.work_seconds; new.work_log := old.work_log;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tasks_enforce_start on tasks;
create trigger tasks_enforce_start before insert or update on tasks
  for each row execute function enforce_task_start();

-- Tareas que ya estaban terminadas o bloqueadas: se crea su único tramo de trabajo
update tasks
set work_log = jsonb_build_array(jsonb_build_object(
      's', started_at, 'e', coalesce(done_at, blocked_at),
      'k', case when status = 'done' then 'done' else 'pause' end,
      'r', case when status = 'blocked' then block_reason else null end))
where status in ('done','blocked') and started_at is not null and coalesce(done_at, blocked_at) is not null
  and work_log = '[]'::jsonb;
