create type public.email_delivery_state as enum (
  'pending',
  'processing',
  'retry',
  'sent',
  'cancelled',
  'failed'
);

create table public.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  publication_event_id uuid not null references public.publication_events (id) on delete cascade,
  recipient_user_id uuid not null references public.profiles (id) on delete cascade,
  recipient_email extensions.citext not null,
  post_title text not null,
  post_slug text not null,
  state public.email_delivery_state not null default 'pending',
  attempt_count integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint email_deliveries_event_recipient_key unique (
    publication_event_id,
    recipient_user_id
  ),
  constraint email_deliveries_attempt_count_nonnegative check (attempt_count >= 0),
  constraint email_deliveries_post_title_not_blank check (length(trim(post_title)) > 0),
  constraint email_deliveries_post_slug_format check (
    post_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint email_deliveries_sent_fields check (
    state <> 'sent'
    or (sent_at is not null and provider_message_id is not null)
  )
);

create index email_deliveries_work_queue_idx
on public.email_deliveries (state, next_attempt_at, created_at);

create index email_deliveries_recipient_idx
on public.email_deliveries (recipient_user_id, created_at desc);

create trigger email_deliveries_set_updated_at
before update on public.email_deliveries
for each row execute function public.set_updated_at();

create or replace function public.queue_publication_email_deliveries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.email_deliveries (
    publication_event_id,
    recipient_user_id,
    recipient_email,
    post_title,
    post_slug
  )
  select
    new.id,
    profiles.id,
    profiles.email,
    posts.title,
    posts.slug
  from public.posts
  cross join public.profiles
  join public.subscriptions on subscriptions.user_id = profiles.id
  where posts.id = new.post_id
    and posts.state = 'published'
    and profiles.access_status = 'active'
    and subscriptions.enabled
  on conflict (publication_event_id, recipient_user_id) do nothing;

  return new;
end;
$$;

create trigger publication_events_queue_email_deliveries
after insert on public.publication_events
for each row execute function public.queue_publication_email_deliveries();

create or replace function public.claim_email_deliveries(p_limit integer default 20)
returns setof public.email_deliveries
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.email_deliveries as delivery
  set state = 'cancelled',
      claimed_at = null,
      last_error = 'Recipient is no longer eligible for this notification.'
  where (
      delivery.state in ('pending', 'retry')
      or (
        delivery.state = 'processing'
        and delivery.claimed_at < now() - interval '10 minutes'
      )
    )
    and not exists (
      select 1
      from public.publication_events
      join public.posts on posts.id = publication_events.post_id
      join public.profiles on profiles.id = delivery.recipient_user_id
      join public.subscriptions on subscriptions.user_id = profiles.id
      where publication_events.id = delivery.publication_event_id
        and posts.state = 'published'
        and profiles.access_status = 'active'
        and subscriptions.enabled
    );

  return query
  with claimable as (
    select delivery.id
    from public.email_deliveries as delivery
    where (
        delivery.state in ('pending', 'retry')
        and delivery.next_attempt_at <= now()
      )
      or (
        delivery.state = 'processing'
        and delivery.claimed_at < now() - interval '10 minutes'
      )
    order by delivery.created_at, delivery.id
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  )
  update public.email_deliveries as delivery
  set state = 'processing',
      attempt_count = delivery.attempt_count + 1,
      claimed_at = now(),
      last_error = null
  from claimable
  where delivery.id = claimable.id
  returning delivery.*;
end;
$$;

alter table public.email_deliveries enable row level security;

create policy "administrators can read email deliveries"
on public.email_deliveries
for select
to authenticated
using (public.is_admin());

revoke all on public.email_deliveries from anon, authenticated;
grant select on public.email_deliveries to authenticated;
grant all on public.email_deliveries to service_role;

revoke all on function public.queue_publication_email_deliveries() from public;
revoke all on function public.claim_email_deliveries(integer) from public;
grant execute on function public.claim_email_deliveries(integer) to service_role;

comment on table public.email_deliveries is
  'Per-recipient first-publication email outbox with provider and retry audit state.';
comment on function public.claim_email_deliveries(integer) is
  'Claims due notification deliveries with a lease so retries do not create concurrent sends.';
