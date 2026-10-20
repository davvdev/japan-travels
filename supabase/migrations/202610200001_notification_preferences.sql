-- Preserve existing opt-ins while allowing story and poll emails separately.
alter table public.subscriptions
  add column stories_enabled boolean not null default false,
  add column polls_enabled boolean not null default false;

update public.subscriptions
set stories_enabled = enabled, polls_enabled = enabled;

-- Keep the old aggregate flag compatible with older application versions and
-- existing unsubscribe links during rollout. New category writes derive it.
create function public.sync_notification_preferences()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.enabled and not (new.stories_enabled or new.polls_enabled) then
      new.stories_enabled := true;
      new.polls_enabled := true;
    end if;
  elsif new.enabled is distinct from old.enabled
    and new.stories_enabled is not distinct from old.stories_enabled
    and new.polls_enabled is not distinct from old.polls_enabled then
    new.stories_enabled := new.enabled;
    new.polls_enabled := new.enabled;
  end if;

  new.enabled := new.stories_enabled or new.polls_enabled;
  if new.enabled then
    new.subscribed_at := coalesce(new.subscribed_at, now());
    new.unsubscribed_at := null;
  else
    new.subscribed_at := null;
    if tg_op = 'UPDATE' and old.enabled then
      new.unsubscribed_at := coalesce(new.unsubscribed_at, now());
    end if;
  end if;
  return new;
end;
$$;

create trigger subscriptions_sync_preferences
before insert or update on public.subscriptions
for each row execute function public.sync_notification_preferences();
revoke all on function public.sync_notification_preferences() from public;

alter table public.subscriptions add constraint subscriptions_category_state
check (enabled = (stories_enabled or polls_enabled));

create function public.cancel_disabled_notification_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.email_deliveries
  set state = 'cancelled', claimed_at = null,
    last_error = 'Notification category disabled before delivery.'
  where recipient_user_id = new.user_id and state in ('pending', 'retry')
    and ((publication_event_id is not null and not new.stories_enabled)
      or (poll_id is not null and not new.polls_enabled));
  return new;
end;
$$;

create trigger subscriptions_cancel_disabled_deliveries
after update on public.subscriptions
for each row execute function public.cancel_disabled_notification_deliveries();
revoke all on function public.cancel_disabled_notification_deliveries() from public;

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
    and subscriptions.stories_enabled
  on conflict (publication_event_id, recipient_user_id) do nothing;

  return new;
end;
$$;

create or replace function public.queue_poll_email_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state <> 'open' then return new; end if;
  insert into public.email_deliveries (
    poll_id, recipient_user_id, recipient_email, post_title, next_attempt_at
  )
  select new.id, profiles.id, profiles.email, new.question, greatest(now(), new.opens_at)
  from public.profiles
  join public.subscriptions on subscriptions.user_id = profiles.id
  where profiles.access_status = 'active' and subscriptions.enabled and subscriptions.polls_enabled
  on conflict (poll_id, recipient_user_id) do nothing;
  return new;
end;
$$;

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
        and ((delivery.publication_event_id is not null and subscriptions.stories_enabled)
          or (delivery.poll_id is not null and subscriptions.polls_enabled))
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

comment on column public.subscriptions.enabled is
  'Aggregate email opt-in; true when at least one notification category is enabled.';
comment on column public.subscriptions.stories_enabled is
  'Opt-in for newly published travel stories and journal entries.';
comment on column public.subscriptions.polls_enabled is
  'Independent opt-in for newly opened destination polls.';
