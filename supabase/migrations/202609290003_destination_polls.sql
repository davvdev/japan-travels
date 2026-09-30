create type public.poll_state as enum ('open', 'closed', 'archived');

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  description text not null default '',
  state public.poll_state not null default 'open',
  opens_at timestamptz not null default now(),
  closes_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint polls_question_not_blank check (
    length(trim(question)) between 1 and 240
  ),
  constraint polls_description_length check (length(description) <= 2000),
  constraint polls_closing_order check (
    closes_at is null or closes_at > opens_at
  )
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  label text not null,
  place_id uuid references public.places (id) on delete restrict,
  position integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint poll_options_label_not_blank check (
    length(trim(label)) between 1 and 120
  ),
  constraint poll_options_position_nonnegative check (position >= 0),
  constraint poll_options_poll_position_key unique (poll_id, position),
  constraint poll_options_id_poll_key unique (id, poll_id)
);

create table public.poll_votes (
  poll_id uuid not null references public.polls (id) on delete cascade,
  option_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  voted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (poll_id, user_id),
  constraint poll_votes_option_belongs_to_poll
    foreign key (option_id, poll_id)
    references public.poll_options (id, poll_id)
    on delete restrict
);

create index polls_visitor_order_idx
on public.polls (state, created_at desc);

create index poll_options_poll_order_idx
on public.poll_options (poll_id, position);

create index poll_votes_option_idx
on public.poll_votes (option_id);

create trigger polls_set_updated_at
before update on public.polls
for each row execute function public.set_updated_at();

create trigger poll_options_set_updated_at
before update on public.poll_options
for each row execute function public.set_updated_at();

create trigger poll_votes_set_updated_at
before update on public.poll_votes
for each row execute function public.set_updated_at();

create or replace function public.create_poll(
  p_actor_id uuid,
  p_question text,
  p_description text,
  p_closes_at timestamptz,
  p_option_labels text[],
  p_option_place_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_poll_id uuid;
  option_count integer;
begin
  perform public.require_active_admin(p_actor_id);

  option_count := coalesce(array_length(p_option_labels, 1), 0);

  if length(trim(coalesce(p_question, ''))) not between 1 and 240 then
    raise exception 'The poll question is invalid';
  end if;

  if length(coalesce(p_description, '')) > 2000 then
    raise exception 'The poll description is too long';
  end if;

  if option_count not between 2 and 8
    or coalesce(array_length(p_option_place_ids, 1), 0) <> option_count
  then
    raise exception 'A poll needs between two and eight options';
  end if;

  if exists (
    select 1
    from unnest(p_option_labels) as option_label
    where length(trim(coalesce(option_label, ''))) not between 1 and 120
  ) then
    raise exception 'Every poll option needs a valid label';
  end if;

  if (
    select count(distinct lower(trim(option_label)))
    from unnest(p_option_labels) as option_label
  ) <> option_count then
    raise exception 'Poll option labels must be unique';
  end if;

  if p_closes_at is not null and p_closes_at <= now() then
    raise exception 'The poll closing time must be in the future';
  end if;

  insert into public.polls (
    question,
    description,
    closes_at,
    created_by
  ) values (
    trim(p_question),
    trim(coalesce(p_description, '')),
    p_closes_at,
    p_actor_id
  )
  returning id into new_poll_id;

  insert into public.poll_options (poll_id, label, place_id, position)
  select
    new_poll_id,
    trim(option_label),
    p_option_place_ids[ordinality],
    ordinality - 1
  from unnest(p_option_labels) with ordinality as options(option_label, ordinality);

  return new_poll_id;
end;
$$;

create or replace function public.close_poll(
  p_actor_id uuid,
  p_poll_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);

  update public.polls
  set state = 'closed',
      closes_at = least(coalesce(closes_at, now()), now())
  where id = p_poll_id
    and state = 'open';

  if not found then
    raise exception 'Only an open poll can be closed';
  end if;
end;
$$;

create or replace function public.archive_poll(
  p_actor_id uuid,
  p_poll_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);

  update public.polls
  set state = 'archived'
  where id = p_poll_id
    and state = 'closed';

  if not found then
    raise exception 'Only a closed poll can be archived';
  end if;
end;
$$;

create or replace function public.cast_poll_vote(
  p_poll_id uuid,
  p_option_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  voter_id uuid := auth.uid();
  selected_poll public.polls%rowtype;
begin
  if voter_id is null or not exists (
    select 1
    from public.profiles
    where id = voter_id
      and access_status = 'active'
  ) then
    raise exception 'An active account is required';
  end if;

  select * into selected_poll
  from public.polls
  where id = p_poll_id
  for update;

  if not found then
    raise exception 'The poll was not found';
  end if;

  if selected_poll.state <> 'open'
    or selected_poll.opens_at > now()
    or (selected_poll.closes_at is not null and selected_poll.closes_at <= now())
  then
    raise exception 'The poll is closed';
  end if;

  if not exists (
    select 1
    from public.poll_options
    where id = p_option_id
      and poll_id = p_poll_id
  ) then
    raise exception 'The poll option was not found';
  end if;

  insert into public.poll_votes (poll_id, option_id, user_id)
  values (p_poll_id, p_option_id, voter_id)
  on conflict (poll_id, user_id) do update
  set option_id = excluded.option_id,
      voted_at = now();
end;
$$;

create or replace function public.get_poll_results(p_poll_id uuid)
returns table (option_id uuid, vote_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null or not exists (
    select 1
    from public.profiles
    where id = viewer_id
      and access_status = 'active'
  ) then
    raise exception 'An active account is required';
  end if;

  if not exists (select 1 from public.polls where id = p_poll_id) then
    raise exception 'The poll was not found';
  end if;

  if not exists (
    select 1
    from public.profiles
    where id = viewer_id
      and role = 'admin'
  ) and not exists (
    select 1
    from public.poll_votes
    where poll_id = p_poll_id
      and user_id = viewer_id
  ) then
    raise exception 'Vote before viewing poll results';
  end if;

  return query
  select
    options.id,
    count(votes.user_id)::bigint
  from public.poll_options as options
  left join public.poll_votes as votes on votes.option_id = options.id
  where options.poll_id = p_poll_id
  group by options.id, options.position
  order by options.position;
end;
$$;

alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

create policy "active users can read polls"
on public.polls
for select
to authenticated
using (public.is_active_user() or public.is_admin());

create policy "active users can read poll options"
on public.poll_options
for select
to authenticated
using (
  public.is_admin()
  or (
    public.is_active_user()
    and exists (
      select 1
      from public.polls
      where polls.id = poll_options.poll_id
    )
  )
);

create policy "active users can read their vote"
on public.poll_votes
for select
to authenticated
using (
  public.is_admin()
  or (user_id = auth.uid() and public.is_active_user())
);

revoke all on public.polls from anon, authenticated;
revoke all on public.poll_options from anon, authenticated;
revoke all on public.poll_votes from anon, authenticated;

grant select on public.polls to authenticated;
grant select on public.poll_options to authenticated;
grant select on public.poll_votes to authenticated;

grant all on public.polls to service_role;
grant all on public.poll_options to service_role;
grant all on public.poll_votes to service_role;

revoke all on function public.create_poll(uuid, text, text, timestamptz, text[], uuid[]) from public;
revoke all on function public.close_poll(uuid, uuid) from public;
revoke all on function public.archive_poll(uuid, uuid) from public;
revoke all on function public.cast_poll_vote(uuid, uuid) from public;
revoke all on function public.get_poll_results(uuid) from public;

grant execute on function public.create_poll(uuid, text, text, timestamptz, text[], uuid[]) to service_role;
grant execute on function public.close_poll(uuid, uuid) to service_role;
grant execute on function public.archive_poll(uuid, uuid) to service_role;
grant execute on function public.cast_poll_vote(uuid, uuid) to authenticated;
grant execute on function public.get_poll_results(uuid) to authenticated;
grant execute on function public.get_poll_results(uuid) to service_role;

comment on table public.polls is
  'Administrator-created destination questions with explicit close and archive states.';
comment on table public.poll_options is
  'Ordered poll choices that may optionally point to an existing place.';
comment on table public.poll_votes is
  'One replaceable choice per active account and poll; voter identities stay private.';
comment on function public.cast_poll_vote(uuid, uuid) is
  'Atomically inserts or changes the authenticated active account vote while the poll is open.';
comment on function public.get_poll_results(uuid) is
  'Returns aggregate counts only after the viewer votes; administrators may always inspect results.';
