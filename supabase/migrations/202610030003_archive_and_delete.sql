-- Archives are reversible for stories and the newest poll only.
alter table public.posts add column archived_at timestamptz;
alter table public.posts add constraint posts_archived_not_published
  check (archived_at is null or state <> 'published');

create or replace function public.archive_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.posts
  set archived_at = now(),
      state = case when state = 'published' then 'unpublished'::public.post_state else state end,
      updated_by = p_actor_id
  where id = p_post_id and archived_at is null;
  if not found then raise exception 'Only a current story can be archived'; end if;
end;
$$;

create or replace function public.unarchive_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.posts set archived_at = null, updated_by = p_actor_id
  where id = p_post_id and archived_at is not null;
  if not found then raise exception 'Only an archived story can be restored'; end if;
end;
$$;

create or replace function public.delete_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare story public.posts%rowtype;
begin
  perform public.require_active_admin(p_actor_id);
  select * into story from public.posts where id = p_post_id for update;
  if not found or (story.state <> 'draft' and story.archived_at is null) then
    raise exception 'Only a draft or archived story can be deleted';
  end if;
  -- Sections, media, publication events and email deliveries cascade away.
  -- The existing photo-assets trigger releases private uploads for reuse.
  delete from public.posts where id = p_post_id;
end;
$$;

create or replace function public.delete_archived_poll(p_actor_id uuid, p_poll_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare poll public.polls%rowtype;
begin
  perform public.require_active_admin(p_actor_id);
  perform pg_catalog.pg_advisory_xact_lock(39127, 1);
  select * into poll from public.polls where id = p_poll_id for update;
  if not found or poll.state <> 'archived' then
    raise exception 'Only an archived poll can be deleted';
  end if;
  -- Votes restrict option deletion, so remove them before cascading options.
  delete from public.poll_votes where poll_id = p_poll_id;
  delete from public.polls where id = p_poll_id;
end;
$$;

-- An older poll may have been restored under the previous rules. Keep its
-- results, but archive it; do not reactivate anything as a migration side effect.
update public.polls set state = 'archived'
where state <> 'archived' and id <> (
  select id from public.polls order by created_at desc, id desc limit 1
);

create or replace function public.unarchive_poll(p_actor_id uuid, p_poll_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  perform pg_catalog.pg_advisory_xact_lock(39127, 1);
  if p_poll_id is distinct from (
    select id from public.polls order by created_at desc, id desc limit 1
  ) then raise exception 'Only the latest poll can be restored'; end if;
  update public.polls
  set state = 'open', opens_at = now(),
      closes_at = case when closes_at > now() then closes_at else null end
  where id = p_poll_id and state = 'archived';
  if not found then raise exception 'Only an archived poll can be restored'; end if;
end;
$$;

create or replace function public.archive_poll(p_actor_id uuid, p_poll_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  perform pg_catalog.pg_advisory_xact_lock(39127, 1);
  if p_poll_id is distinct from (
    select id from public.polls order by created_at desc, id desc limit 1
  ) then raise exception 'Only the latest poll can be archived'; end if;
  update public.polls set state = 'archived'
  where id = p_poll_id and state <> 'archived';
  if not found then raise exception 'Only a current poll can be archived'; end if;
end;
$$;

revoke all on function public.archive_post(uuid, uuid) from public;
revoke all on function public.unarchive_post(uuid, uuid) from public;
revoke all on function public.delete_post(uuid, uuid) from public;
revoke all on function public.delete_archived_poll(uuid, uuid) from public;
grant execute on function public.archive_post(uuid, uuid) to service_role;
grant execute on function public.unarchive_post(uuid, uuid) to service_role;
grant execute on function public.delete_post(uuid, uuid) to service_role;
grant execute on function public.delete_archived_poll(uuid, uuid) to service_role;
