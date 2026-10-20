begin;
select plan(18);

update public.email_deliveries set state = 'cancelled', claimed_at = null
where state in ('pending', 'processing', 'retry');
update public.subscriptions set enabled = false where enabled;

insert into auth.users(id, email) values
('b1000000-0000-0000-0000-000000000001', 'preferences-admin@example.test'),
('b2000000-0000-0000-0000-000000000002', 'preferences-stories@example.test'),
('b3000000-0000-0000-0000-000000000003', 'preferences-polls@example.test'),
('b4000000-0000-0000-0000-000000000004', 'preferences-both@example.test'),
('b5000000-0000-0000-0000-000000000005', 'preferences-neither@example.test'),
('b6000000-0000-0000-0000-000000000006', 'preferences-revoked@example.test');
update public.profiles set role = 'admin' where id = 'b1000000-0000-0000-0000-000000000001';
update public.profiles set access_status = 'revoked' where id = 'b6000000-0000-0000-0000-000000000006';
select ok((select not enabled and not stories_enabled and not polls_enabled from public.subscriptions
  where user_id = 'b5000000-0000-0000-0000-000000000005'), 'new accounts start opted out of both categories');
update public.subscriptions set stories_enabled = true
where user_id in ('b2000000-0000-0000-0000-000000000002', 'b4000000-0000-0000-0000-000000000004', 'b6000000-0000-0000-0000-000000000006');
update public.subscriptions set polls_enabled = true
where user_id in ('b3000000-0000-0000-0000-000000000003', 'b4000000-0000-0000-0000-000000000004', 'b6000000-0000-0000-0000-000000000006');
select ok((select enabled and stories_enabled and not polls_enabled from public.subscriptions
  where user_id = 'b2000000-0000-0000-0000-000000000002'), 'story-only preference derives a valid aggregate opt-in');
select ok((select enabled and not stories_enabled and polls_enabled from public.subscriptions
  where user_id = 'b3000000-0000-0000-0000-000000000003'), 'poll-only preference derives a valid aggregate opt-in');

insert into public.posts(id,title,slug,state,first_published_at,created_by,updated_by)
values ('b7000000-0000-0000-0000-000000000007','Preference fixture','preference-fixture','published',now(),
'b1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000001');
insert into public.publication_events(post_id,initiated_by)
values ('b7000000-0000-0000-0000-000000000007','b1000000-0000-0000-0000-000000000001');
create temp table preference_poll as select public.create_poll(
'b1000000-0000-0000-0000-000000000001','Preference poll','',null,
array['Kyoto','Nara'],array[null,null]::uuid[]) as id;

select is((select count(*) from public.email_deliveries where publication_event_id is not null and post_slug = 'preference-fixture'),
2::bigint,'stories queue only story-only and both-category recipients');
select is((select count(*) from public.email_deliveries where poll_id = (select id from preference_poll)),
2::bigint,'polls queue only poll-only and both-category recipients');
select is((select count(*) from public.email_deliveries where recipient_user_id in (
'b5000000-0000-0000-0000-000000000005','b6000000-0000-0000-0000-000000000006')),
0::bigint,'neither-category and revoked accounts receive no deliveries');
select ok(not exists(select 1 from public.email_deliveries where recipient_user_id = 'b3000000-0000-0000-0000-000000000003'
and publication_event_id is not null), 'poll-only subscriber never queues a story');
select ok(not exists(select 1 from public.email_deliveries where recipient_user_id = 'b2000000-0000-0000-0000-000000000002'
and poll_id is not null), 'story-only subscriber never queues a poll');

update public.subscriptions set stories_enabled = false where user_id = 'b2000000-0000-0000-0000-000000000002';
select is((select state::text from public.email_deliveries where recipient_user_id = 'b2000000-0000-0000-0000-000000000002'),
'cancelled','disabling stories cancels a queued story immediately');
select is((select state::text from public.email_deliveries where recipient_user_id = 'b3000000-0000-0000-0000-000000000003'),
'pending','disabling another account''s stories preserves a queued poll');
update public.subscriptions set polls_enabled = false where user_id = 'b4000000-0000-0000-0000-000000000004';
select is((select state::text from public.email_deliveries where recipient_user_id = 'b4000000-0000-0000-0000-000000000004' and poll_id is not null),
'cancelled','disabling polls cancels only that category');
select is((select state::text from public.email_deliveries where recipient_user_id = 'b4000000-0000-0000-0000-000000000004' and publication_event_id is not null),
'pending','story opt-in remains active when polls are disabled');
select is((select count(*) from public.claim_email_deliveries(20)),2::bigint,'worker claims only the remaining eligible story and poll');

update public.subscriptions set enabled = false where user_id in (
'b3000000-0000-0000-0000-000000000003','b4000000-0000-0000-0000-000000000004');
select ok((select not enabled and not stories_enabled and not polls_enabled from public.subscriptions
where user_id = 'b4000000-0000-0000-0000-000000000004'),'legacy unsubscribe disables both categories');
update public.email_deliveries set state = 'retry',claimed_at = null
where recipient_user_id in ('b3000000-0000-0000-0000-000000000003','b4000000-0000-0000-0000-000000000004');
select is((select count(*) from public.claim_email_deliveries(20)),0::bigint,'worker rechecks preferences before retrying existing deliveries');
update public.subscriptions set enabled = true where user_id = 'b4000000-0000-0000-0000-000000000004';
select ok((select stories_enabled and polls_enabled from public.subscriptions where user_id = 'b4000000-0000-0000-0000-000000000004'),
'legacy subscribe remains compatible during deployment');
select is((select count(*) from public.email_deliveries where recipient_user_id = 'b4000000-0000-0000-0000-000000000004' and state = 'pending'),
0::bigint,'re-enabling notifications does not resurrect cancelled historical messages');
select is((select access_status::text from public.profiles where id = 'b2000000-0000-0000-0000-000000000002'),
'active','notification preferences never revoke website access');
select * from finish();
rollback;
