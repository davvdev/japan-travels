begin;

select plan(18);

-- Keep this transaction deterministic when the developer's local outbox has
-- pending records from manual testing. The rollback restores their state.
update public.email_deliveries
set state = 'cancelled',
    claimed_at = null,
    last_error = 'Temporarily isolated by the database test.'
where state in ('pending', 'processing', 'retry');

update public.subscriptions
set enabled = false,
    unsubscribed_at = now()
where enabled;

insert into auth.users (id, email)
values
  ('91000000-0000-0000-0000-000000000001', 'email-admin@example.test'),
  ('92000000-0000-0000-0000-000000000002', 'email-reader@example.test'),
  ('93000000-0000-0000-0000-000000000003', 'email-opted-out@example.test'),
  ('94000000-0000-0000-0000-000000000004', 'email-revoked@example.test');

update public.profiles
set role = 'admin'
where id = '91000000-0000-0000-0000-000000000001';

update public.profiles
set access_status = 'revoked'
where id = '94000000-0000-0000-0000-000000000004';

update public.subscriptions
set enabled = true,
    subscribed_at = now(),
    unsubscribed_at = null
where user_id in (
  '92000000-0000-0000-0000-000000000002',
  '94000000-0000-0000-0000-000000000004'
);

insert into public.posts (
  id,
  title,
  slug,
  summary,
  created_by,
  updated_by
)
values (
  '95000000-0000-0000-0000-000000000005',
  'An email fixture story',
  'email-fixture-story',
  'A notification test story.',
  '91000000-0000-0000-0000-000000000001',
  '91000000-0000-0000-0000-000000000001'
);

insert into public.post_sections (
  id,
  post_id,
  heading,
  body,
  position,
  anchor
)
values (
  '96000000-0000-0000-0000-000000000006',
  '95000000-0000-0000-0000-000000000005',
  'Email fixture section',
  'Only the first publication should notify.',
  0,
  'email-fixture-section'
);

insert into public.media (
  id,
  section_id,
  kind,
  position,
  alt_text
)
values (
  '97000000-0000-0000-0000-000000000007',
  '96000000-0000-0000-0000-000000000006',
  'video',
  0,
  'A notification fixture video'
);

insert into public.video_assets (media_id, provider, external_id)
values (
  '97000000-0000-0000-0000-000000000007',
  'youtube',
  'dQw4w9WgXcQ'
);

select is(
  public.publish_post(
    '91000000-0000-0000-0000-000000000001',
    '95000000-0000-0000-0000-000000000005'
  ),
  true,
  'the first publication reports that it is new'
);

select is(
  (
    select count(*)
    from public.publication_events
    where post_id = '95000000-0000-0000-0000-000000000005'
  ),
  1::bigint,
  'the first publication creates one durable event'
);

select is(
  (
    select count(*)
    from public.email_deliveries
    where publication_event_id = (
      select id
      from public.publication_events
      where post_id = '95000000-0000-0000-0000-000000000005'
    )
      and recipient_user_id in (
        '92000000-0000-0000-0000-000000000002',
        '93000000-0000-0000-0000-000000000003',
        '94000000-0000-0000-0000-000000000004'
      )
  ),
  1::bigint,
  'only active opted-in accounts enter the delivery outbox'
);

select is(
  (
    select recipient_email::text
    from public.email_deliveries
    where publication_event_id = (
      select id
      from public.publication_events
      where post_id = '95000000-0000-0000-0000-000000000005'
    )
      and recipient_user_id in (
        '92000000-0000-0000-0000-000000000002',
        '93000000-0000-0000-0000-000000000003',
        '94000000-0000-0000-0000-000000000004'
      )
  ),
  'email-reader@example.test',
  'the outbox snapshots the eligible recipient address'
);

select results_eq(
  $$
    select post_title, post_slug, state::text, attempt_count
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  $$,
  $$ values ('An email fixture story', 'email-fixture-story', 'pending', 0) $$,
  'the queued delivery snapshots the publication and begins pending'
);

select is(
  public.publish_post(
    '91000000-0000-0000-0000-000000000001',
    '95000000-0000-0000-0000-000000000005'
  ),
  false,
  'publishing the same story again is not a first publication'
);

select is(
  (
    select count(*)
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  ),
  1::bigint,
  'republishing cannot duplicate a delivery'
);

update public.posts
set title = 'An edited email fixture story'
where id = '95000000-0000-0000-0000-000000000005';

select is(
  (
    select count(*)
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  ),
  1::bigint,
  'editing a published story cannot create another delivery'
);

select is(
  (select count(*) from public.claim_email_deliveries(10)),
  1::bigint,
  'the worker atomically claims one due delivery'
);

select results_eq(
  $$
    select state::text, attempt_count
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  $$,
  $$ values ('processing', 1) $$,
  'claiming leases the delivery and increments its attempt count'
);

select is(
  (select count(*) from public.claim_email_deliveries(10)),
  0::bigint,
  'a leased delivery cannot be claimed concurrently'
);

update public.email_deliveries
set state = 'retry',
    claimed_at = null,
    next_attempt_at = now()
where recipient_user_id = '92000000-0000-0000-0000-000000000002';

update public.subscriptions
set enabled = false,
    unsubscribed_at = now()
where user_id = '92000000-0000-0000-0000-000000000002';

select is(
  (select count(*) from public.claim_email_deliveries(10)),
  0::bigint,
  'an unsubscribe prevents a queued retry from being claimed'
);

select is(
  (
    select state::text
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  ),
  'cancelled',
  'the ineligible queued delivery is retained as cancelled audit history'
);

select is(
  (
    select access_status::text
    from public.profiles
    where id = '92000000-0000-0000-0000-000000000002'
  ),
  'active',
  'unsubscribing does not revoke journal access'
);

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-0000-0000-000000000002';

select is(
  (
    select count(*)
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  ),
  0::bigint,
  'visitors cannot read delivery audit records'
);

select ok(
  not has_table_privilege('authenticated', 'public.email_deliveries', 'UPDATE'),
  'visitors cannot mutate delivery audit records'
);

set local request.jwt.claim.sub = '91000000-0000-0000-0000-000000000001';

select is(
  (
    select count(*)
    from public.email_deliveries
    where recipient_user_id = '92000000-0000-0000-0000-000000000002'
  ),
  1::bigint,
  'the administrator can inspect delivery audit records'
);

reset role;

select ok(
  not has_function_privilege(
    'authenticated',
    'public.claim_email_deliveries(integer)',
    'EXECUTE'
  ),
  'visitors cannot invoke the delivery worker claim function'
);

select * from finish();

rollback;
