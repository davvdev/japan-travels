begin;
select plan(26);

insert into auth.users(id, email) values
  ('b1000000-0000-0000-0000-000000000001', 'archive-admin@example.test'),
  ('b1000000-0000-0000-0000-000000000002', 'archive-reader@example.test');
update public.profiles set role = 'admin' where id = 'b1000000-0000-0000-0000-000000000001';

insert into public.posts(id, title, slug, state, first_published_at, created_by, updated_by) values
  ('b2000000-0000-0000-0000-000000000001', 'Archive fixture live', 'archive-fixture-live', 'published', now(), 'b1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001'),
  ('b2000000-0000-0000-0000-000000000002', 'Archive fixture draft', 'archive-fixture-draft', 'draft', null, 'b1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001');
insert into public.post_sections(id, post_id, heading, anchor, position) values
  ('b3000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'A section', 'a-section', 0);
insert into public.publication_events(post_id, initiated_by) values
  ('b2000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001');

select ok(not has_function_privilege('anon', 'public.archive_post(uuid, uuid)', 'EXECUTE'), 'anonymous callers cannot archive stories');
select ok(not has_function_privilege('authenticated', 'public.delete_post(uuid, uuid)', 'EXECUTE'), 'visitors cannot delete stories');
select ok(not has_function_privilege('authenticated', 'public.delete_archived_poll(uuid, uuid)', 'EXECUTE'), 'visitors cannot delete polls');
select throws_ok($$select public.archive_post('b1000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001')$$, 'P0001', 'An active administrator is required', 'archive verifies the actor even under a privileged call');
select throws_ok($$select public.delete_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001')$$, 'P0001', 'Only a draft or archived story can be deleted', 'a published story cannot be deleted');
select lives_ok($$select public.delete_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002')$$, 'a draft can be deleted directly');
select is((select count(*) from public.posts where id = 'b2000000-0000-0000-0000-000000000002'), 0::bigint, 'draft deletion removes its record');
select lives_ok($$select public.archive_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001')$$, 'a published story can be archived');
select ok((select archived_at is not null and state = 'draft' from public.posts where id = 'b2000000-0000-0000-0000-000000000001'), 'archive hides publication and marks the story archived');
select throws_ok($$update public.posts set state = 'published' where id = 'b2000000-0000-0000-0000-000000000001'$$, '23514', null, 'the database prevents publishing an archived story');
select lives_ok($$select public.unarchive_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001')$$, 'an archived story can be restored');
select ok((select archived_at is null and state = 'draft' from public.posts where id = 'b2000000-0000-0000-0000-000000000001'), 'restoring returns the story to draft without republishing');
select ok((select first_published_at is not null from public.posts where id = 'b2000000-0000-0000-0000-000000000001'), 'restoring a draft retains first-publication history');
select public.archive_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001');
select lives_ok($$select public.delete_post('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001')$$, 'an archived story can be permanently deleted');
select is((select count(*) from public.post_sections where post_id = 'b2000000-0000-0000-0000-000000000001'), 0::bigint, 'story deletion also removes sections');
select is((select count(*) from public.publication_events where post_id = 'b2000000-0000-0000-0000-000000000001'), 0::bigint, 'story deletion removes its publication event');

-- This transaction rolls back, preserving the user's current poll.
insert into public.polls(id, question, state, created_at, created_by) values
  ('b4000000-0000-0000-0000-000000000001', 'Archive fixture old poll', 'archived', now() - interval '1 day', 'b1000000-0000-0000-0000-000000000001'),
  ('b4000000-0000-0000-0000-000000000002', 'Archive fixture latest poll', 'open', now(), 'b1000000-0000-0000-0000-000000000001');
insert into public.poll_options(id, poll_id, label, position) values
  ('b5000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000001', 'Tokyo', 0);
insert into public.poll_votes(poll_id, option_id, user_id) values
  ('b4000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002');
select throws_ok($$select public.unarchive_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000001')$$, 'P0001', 'Only the latest poll can be restored', 'older archived polls cannot be unarchived');
select throws_ok($$select public.delete_archived_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002')$$, 'P0001', 'Only an archived poll can be deleted', 'a current poll cannot be deleted');
select lives_ok($$select public.delete_archived_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000001')$$, 'an old archived poll can be deleted with votes');
select is((select count(*) from public.poll_votes where poll_id = 'b4000000-0000-0000-0000-000000000001'), 0::bigint, 'deleting a poll removes its votes');
select is((select count(*) from public.poll_options where poll_id = 'b4000000-0000-0000-0000-000000000001'), 0::bigint, 'deleting a poll removes its options');
select public.close_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002');
insert into public.poll_options(id, poll_id, label, position) values
  ('b5000000-0000-0000-0000-000000000002', 'b4000000-0000-0000-0000-000000000002', 'Kyoto', 0);
set local role authenticated;
set local request.jwt.claim.sub = 'b1000000-0000-0000-0000-000000000002';
select results_eq(
  $$select * from public.get_poll_results('b4000000-0000-0000-0000-000000000002')$$,
  $$values ('b5000000-0000-0000-0000-000000000002'::uuid, 0::bigint)$$,
  'an invited non-voter can see closed aggregate results'
);
select throws_ok($$select public.cast_poll_vote('b4000000-0000-0000-0000-000000000002', 'b5000000-0000-0000-0000-000000000002')$$, 'P0001', 'The poll is closed', 'closed result visibility does not reopen voting');
reset role;
update public.profiles set access_status = 'revoked' where id = 'b1000000-0000-0000-0000-000000000002';
set local role authenticated;
select throws_ok($$select * from public.get_poll_results('b4000000-0000-0000-0000-000000000002')$$, 'P0001', 'An active account is required', 'revoked users cannot read closed totals');
reset role;
select public.archive_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002');
select lives_ok($$select public.unarchive_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002')$$, 'the newest archived poll can still be reopened');
update public.profiles set access_status = 'revoked' where id = 'b1000000-0000-0000-0000-000000000001';
select throws_ok($$select public.archive_poll('b1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002')$$, 'P0001', 'An active administrator is required', 'revoked administrators cannot mutate archives');

select * from finish();
rollback;
