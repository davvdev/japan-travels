begin;
select plan(18);

-- All fixture changes roll back, including any existing local subscriptions.
update public.email_deliveries set state = 'cancelled', claimed_at = null
where state in ('pending', 'processing', 'retry');
update public.subscriptions set enabled = false, unsubscribed_at = now() where enabled;

insert into auth.users(id, email) values
('a1000000-0000-0000-0000-000000000001', 'poll-email-admin@example.test'),
('a2000000-0000-0000-0000-000000000002', 'poll-email-reader@example.test'),
('a3000000-0000-0000-0000-000000000003', 'poll-email-off@example.test'),
('a4000000-0000-0000-0000-000000000004', 'poll-email-revoked@example.test');
update public.profiles set role = 'admin' where id = 'a1000000-0000-0000-0000-000000000001';
update public.profiles set access_status = 'revoked' where id = 'a4000000-0000-0000-0000-000000000004';
update public.subscriptions set enabled = true, subscribed_at = now(), unsubscribed_at = null where user_id in (
'a2000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000004');

create temp table email_poll_one as select public.create_poll(
  'a1000000-0000-0000-0000-000000000001', 'Nara or Tokyo?', '', null,
  array['Nara','Tokyo'], array[null,null]::uuid[]
) as id;

select is((select count(*) from public.email_deliveries where poll_id = (select id from email_poll_one)), 1::bigint,
  'creation queues exactly one active opted-in recipient');
select is((select recipient_email::text from public.email_deliveries where poll_id = (select id from email_poll_one)),
  'poll-email-reader@example.test', 'opted-out and revoked friends are excluded');
select ok((select post_title = 'Nara or Tokyo?' and post_slug is null and publication_event_id is null
  from public.email_deliveries where poll_id = (select id from email_poll_one)), 'poll payload has no invented story URL');

select throws_ok($$insert into public.email_deliveries(poll_id,recipient_user_id,recipient_email,post_title)
  select id,'a2000000-0000-0000-0000-000000000002','poll-email-reader@example.test','Nara or Tokyo?' from email_poll_one$$,
  '23505', null, 'the same poll cannot queue the same recipient twice');
select is((select count(*) from public.claim_email_deliveries(10)), 1::bigint, 'worker claims a poll email');
select is((select count(*) from public.claim_email_deliveries(10)), 0::bigint, 'concurrent workers cannot reclaim its lease');
update public.email_deliveries set state = 'retry', claimed_at = null where poll_id = (select id from email_poll_one);
update public.subscriptions set enabled = false, unsubscribed_at = now() where user_id = 'a2000000-0000-0000-0000-000000000002';
select is((select count(*) from public.claim_email_deliveries(10)), 0::bigint, 'unsubscribe prevents poll delivery');
select is((select state::text from public.email_deliveries where poll_id = (select id from email_poll_one)),
  'cancelled', 'ineligible delivery is cancelled');
select is((select access_status::text from public.profiles where id = 'a2000000-0000-0000-0000-000000000002'),
  'active', 'unsubscribe preserves website access');

update public.subscriptions set enabled = true, subscribed_at = now(), unsubscribed_at = null where user_id = 'a2000000-0000-0000-0000-000000000002';
create temp table email_poll_two as select public.create_poll(
  'a1000000-0000-0000-0000-000000000001', 'Kyoto or Osaka?', '', null,
  array['Kyoto','Osaka'], array[null,null]::uuid[]
) as id;
update public.polls set created_at = now() + interval '1 second' where id = (select id from email_poll_two);
select is((select count(*) from public.email_deliveries where poll_id = (select id from email_poll_two)), 1::bigint,
  'a genuinely new poll queues another notification');
select is((select state::text from public.polls where id = (select id from email_poll_one)), 'archived', 'new poll archives the old poll');
update public.polls set question = 'Edited poll question' where id = (select id from email_poll_two);
select is((select count(*) from public.email_deliveries where poll_id = (select id from email_poll_two)), 1::bigint,
  'editing a poll does not resend');
select public.archive_poll('a1000000-0000-0000-0000-000000000001', (select id from email_poll_two));
select public.unarchive_poll('a1000000-0000-0000-0000-000000000001', (select id from email_poll_two));
select is((select count(*) from public.email_deliveries where poll_id = (select id from email_poll_two)), 1::bigint,
  'reopening a poll does not resend');
select public.close_poll('a1000000-0000-0000-0000-000000000001', (select id from email_poll_two));
select is((select count(*) from public.claim_email_deliveries(10)), 0::bigint, 'closed poll emails are no longer sent');
select is((select state::text from public.email_deliveries where poll_id = (select id from email_poll_two)), 'cancelled',
  'closed poll delivery is retained as cancelled audit history');

set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000002';
select is((select count(*) from public.email_deliveries), 0::bigint, 'visitors cannot inspect recipients');
select ok(not has_table_privilege('authenticated','public.email_deliveries','UPDATE'), 'visitors cannot mutate the outbox');
select ok(not has_function_privilege('authenticated','public.claim_email_deliveries(integer)','EXECUTE'),
  'visitors cannot run the delivery worker');
reset role;
select * from finish();
rollback;
