-- User-approved: closed poll totals are visible to all active invitees.
-- Open polls still require voting first; individual vote rows stay private.
create or replace function public.get_poll_results(p_poll_id uuid)
returns table (option_id uuid, vote_count bigint)
language plpgsql stable security definer set search_path = '' as $$
declare viewer_id uuid := auth.uid();
begin
  if viewer_id is null or not exists (
    select 1 from public.profiles where id = viewer_id and access_status = 'active'
  ) then raise exception 'An active account is required'; end if;
  if not exists (select 1 from public.polls where id = p_poll_id) then
    raise exception 'The poll was not found';
  end if;
  if not exists (select 1 from public.profiles where id = viewer_id and role = 'admin')
    and not exists (select 1 from public.poll_votes where poll_id = p_poll_id and user_id = viewer_id)
    and not exists (
      select 1 from public.polls where id = p_poll_id
      and (state = 'closed' or (state = 'open' and closes_at <= now()))
    ) then raise exception 'Vote before viewing poll results'; end if;
  return query
  select options.id, count(votes.user_id)::bigint
  from public.poll_options as options
  left join public.poll_votes as votes on votes.option_id = options.id
  where options.poll_id = p_poll_id
  group by options.id, options.position order by options.position;
end;
$$;

comment on function public.get_poll_results(uuid) is
  'Private aggregate counts: vote first while open; active invitees may inspect closed results. Never returns voter identities.';
