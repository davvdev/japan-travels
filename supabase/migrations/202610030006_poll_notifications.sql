-- Reuse the private, opt-in outbox for polls as well as first publications.
-- Historical post_title stores the story title or poll question.
alter table public.email_deliveries
  alter column publication_event_id drop not null,
  alter column post_slug drop not null,
  add column poll_id uuid references public.polls(id) on delete cascade,
  add constraint email_deliveries_target check (
    (publication_event_id is not null and poll_id is null and post_slug is not null)
    or (publication_event_id is null and poll_id is not null and post_slug is null)
  ),
  add constraint email_deliveries_poll_recipient_key unique (poll_id, recipient_user_id);

create function public.queue_poll_email_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state <> 'open' then return new; end if;
  insert into public.email_deliveries (
    poll_id, recipient_user_id, recipient_email, post_title, next_attempt_at
  )
  select new.id, profiles.id, profiles.email, new.question, greatest(now(), new.opens_at)
  from public.profiles
  join public.subscriptions on subscriptions.user_id = profiles.id
  where profiles.access_status = 'active' and subscriptions.enabled
  on conflict (poll_id, recipient_user_id) do nothing;
  return new;
end;
$$;

-- Only creation, never edits, closing or reopening. No backfill of old polls.
create trigger polls_queue_email_deliveries
after insert on public.polls
for each row execute function public.queue_poll_email_deliveries();
revoke all on function public.queue_poll_email_deliveries() from public;

create or replace function public.claim_email_deliveries(p_limit integer default 20)
returns setof public.email_deliveries
language plpgsql security definer set search_path = '' as $$
begin
  update public.email_deliveries as delivery
  set state = 'cancelled', claimed_at = null,
      last_error = 'Recipient or notification is no longer eligible.'
  where (
    delivery.state in ('pending', 'retry')
    or (delivery.state = 'processing' and delivery.claimed_at < now() - interval '10 minutes')
  ) and (
    not exists (
      select 1 from public.profiles
      join public.subscriptions on subscriptions.user_id = profiles.id
      where profiles.id = delivery.recipient_user_id
        and profiles.access_status = 'active' and subscriptions.enabled
    )
    or (delivery.publication_event_id is not null and not exists (
      select 1 from public.publication_events
      join public.posts on posts.id = publication_events.post_id
      where publication_events.id = delivery.publication_event_id and posts.state = 'published'
    ))
    or (delivery.poll_id is not null and not exists (
      select 1 from public.polls where polls.id = delivery.poll_id
        and polls.state = 'open' and (polls.closes_at is null or polls.closes_at > now())
    ))
  );

  return query
  with claimable as (
    select delivery.id from public.email_deliveries as delivery
    where (delivery.state in ('pending', 'retry') and delivery.next_attempt_at <= now())
       or (delivery.state = 'processing' and delivery.claimed_at < now() - interval '10 minutes')
    order by delivery.created_at, delivery.id
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  )
  update public.email_deliveries as delivery
  set state = 'processing', attempt_count = delivery.attempt_count + 1,
      claimed_at = now(), last_error = null
  from claimable where delivery.id = claimable.id returning delivery.*;
end;
$$;

comment on table public.email_deliveries is
  'Private opt-in story and poll outbox, one delivery per event and recipient.';
