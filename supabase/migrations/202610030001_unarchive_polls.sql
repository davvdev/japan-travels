-- Restoring history does not reopen voting or change deadlines/results.
create or replace function public.unarchive_poll(p_actor_id uuid, p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);

  update public.polls
  set state = 'closed'
  where id = p_poll_id and state = 'archived';

  if not found then
    raise exception 'Only an archived poll can be restored';
  end if;
end;
$$;

revoke all on function public.unarchive_poll(uuid, uuid) from public;
grant execute on function public.unarchive_poll(uuid, uuid) to service_role;
comment on function public.unarchive_poll(uuid, uuid) is
  'Restores an archived destination poll to closed history without reopening voting.';
