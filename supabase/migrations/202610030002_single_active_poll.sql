-- Keep the newest open poll (or latest closed one) as the current switch.
-- Older records and votes are archived, never deleted.
update public.polls
set state = 'archived'
where state <> 'archived'
  and id <> (
    select id from public.polls where state <> 'archived'
    order by (state = 'open') desc, created_at desc, id desc limit 1
  );

create unique index polls_one_current_idx on public.polls ((true))
where state <> 'archived';

create or replace function public.switch_current_poll()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.state = 'archived' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.state <> 'archived' then return new; end if;
  end if;

  -- All creation/reactivation shares one transaction lock across connections.
  perform pg_catalog.pg_advisory_xact_lock(39127, 1);
  update public.polls set state = 'archived'
  where state <> 'archived' and id is distinct from new.id;
  return new;
end;
$$;

revoke all on function public.switch_current_poll() from public;
create trigger polls_switch_current
before insert or update of state on public.polls
for each row execute function public.switch_current_poll();

create or replace function public.unarchive_poll(p_actor_id uuid, p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);
  perform pg_catalog.pg_advisory_xact_lock(39127, 1);
  update public.polls
  set state = 'open',
      opens_at = now(),
      closes_at = case when closes_at > now() then closes_at else null end
  where id = p_poll_id and state = 'archived';
  if not found then
    raise exception 'Only an archived poll can be restored';
  end if;
end;
$$;

create or replace function public.archive_poll(p_actor_id uuid, p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.polls set state = 'archived'
  where id = p_poll_id and state <> 'archived';
  if not found then
    raise exception 'Only a current poll can be archived';
  end if;
end;
$$;

comment on function public.unarchive_poll(uuid, uuid) is
  'Reopens an archived poll, preserving votes, clearing expired deadlines and archiving the previous current poll.';
