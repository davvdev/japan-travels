-- User-facing story lifecycle: Draft, Published, Archived. Restored stories
-- become drafts without losing their first-publication/email history.
alter table public.posts drop constraint posts_publication_state;
alter table public.posts add constraint posts_publication_state
  check (state <> 'published' or first_published_at is not null);
update public.posts set state = 'draft' where state = 'unpublished';
-- Retain the old enum label for migration compatibility, but prohibit new rows
-- using it. Archived is represented by archived_at on a non-published draft.
alter table public.posts add constraint posts_supported_state
  check (state in ('draft', 'published'));

create or replace function public.archive_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.posts
  set archived_at = now(), state = 'draft', updated_by = p_actor_id
  where id = p_post_id and archived_at is null;
  if not found then raise exception 'Only a current story can be archived'; end if;
end;
$$;

create or replace function public.unarchive_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.posts set archived_at = null, state = 'draft', updated_by = p_actor_id
  where id = p_post_id and archived_at is not null;
  if not found then raise exception 'Only an archived story can be restored'; end if;
end;
$$;

-- Compatibility for older server actions: hide as a draft, never reintroduce
-- the removed Unpublished status. Current UI uses Archive instead.
create or replace function public.unpublish_post(p_actor_id uuid, p_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_active_admin(p_actor_id);
  update public.posts set state = 'draft', updated_by = p_actor_id
  where id = p_post_id and state = 'published';
  if not found then raise exception 'Only a published story can be unpublished'; end if;
end;
$$;
