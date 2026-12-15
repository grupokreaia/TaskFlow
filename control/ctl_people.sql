-- Control administrativo: DNI y cargo del colaborador vienen de TaskFlow.
-- Aplicar en Supabase (SQL Editor) y luego borrar este archivo del repo.
create or replace function public.ctl_people()
returns table(user_id uuid, dni text, cargo text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, pp.dni, p.cargo
  from public.profiles p
  left join public.profile_private pp on pp.user_id = p.id
  where public.ctl_can_access();
$$;

revoke all on function public.ctl_people() from public, anon;
grant execute on function public.ctl_people() to authenticated;
