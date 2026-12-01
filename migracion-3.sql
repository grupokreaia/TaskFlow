-- TaskFlow · migración 3: solo el colaborador dueño puede iniciar su tarea
create or replace function enforce_task_start() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'todo' then raise exception 'Las tareas nuevas deben crearse en Por Hacer'; end if;
  elsif new.status = 'doing' and old.status is distinct from 'doing' then
    if auth.uid() is distinct from new.owner then
      raise exception 'Solo el colaborador asignado puede iniciar su tarea';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tasks_enforce_start on tasks;
create trigger tasks_enforce_start before insert or update on tasks
  for each row execute function enforce_task_start();
