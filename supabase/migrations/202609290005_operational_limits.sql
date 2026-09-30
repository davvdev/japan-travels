-- Shared, atomic fixed-window limits. Store opaque keys, not emails or IPs.
create table public.request_limits (
  key_hash text primary key check (key_hash ~ '^[a-f0-9]{64}$'),
  request_count integer not null check (request_count > 0),
  expires_at timestamptz not null
);
create index request_limits_expiry_idx on public.request_limits (expires_at);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;
grant all on public.request_limits to service_role;

create function public.consume_request_limit(
  p_key_hash text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  window_started_at timestamptz := clock_timestamp();
  consumed integer;
begin
  if p_key_hash is null or p_key_hash !~ '^[a-f0-9]{64}$'
    or p_max_requests is null or p_max_requests not between 1 and 10000
    or p_window_seconds is null or p_window_seconds not between 1 and 86400
  then
    raise exception 'Invalid rate limit configuration';
  end if;

  delete from public.request_limits where expires_at < window_started_at;

  insert into public.request_limits as limits (key_hash, request_count, expires_at)
  values (p_key_hash, 1, window_started_at + make_interval(secs => p_window_seconds))
  on conflict (key_hash) do update
  set request_count = least(limits.request_count + 1, p_max_requests + 1)
  returning request_count into consumed;

  return consumed <= p_max_requests;
end;
$$;
revoke all on function public.consume_request_limit(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.consume_request_limit(text, integer, integer)
to service_role;

-- Enforce inside the voting function too, not just the website form.
create or replace function public.cast_poll_vote(p_poll_id uuid, p_option_id uuid)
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
    select 1 from public.profiles where id = voter_id and access_status = 'active'
  ) then
    raise exception 'An active account is required';
  end if;

  select * into selected_poll from public.polls where id = p_poll_id for update;
  if not found then
    raise exception 'The poll was not found';
  end if;
  if selected_poll.state <> 'open' or selected_poll.opens_at > now()
    or (selected_poll.closes_at is not null and selected_poll.closes_at <= now())
  then
    raise exception 'The poll is closed';
  end if;
  if not exists (
    select 1 from public.poll_options where id = p_option_id and poll_id = p_poll_id
  ) then
    raise exception 'The poll option was not found';
  end if;

  if not public.consume_request_limit(
    encode(extensions.digest('vote:' || voter_id::text, 'sha256'), 'hex'), 30, 60
  ) then
    raise exception using errcode = 'P0429', message = 'Voting rate limit exceeded';
  end if;

  insert into public.poll_votes (poll_id, option_id, user_id)
  values (p_poll_id, p_option_id, voter_id)
  on conflict (poll_id, user_id) do update
  set option_id = excluded.option_id, voted_at = now();
end;
$$;
