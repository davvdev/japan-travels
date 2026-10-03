begin;

select plan(38);

-- Isolate fixture label lookups from real polls; rollback restores all records.
delete from public.polls;

insert into auth.users (id, email)
values
  ('a1000000-0000-0000-0000-000000000001', 'poll-admin@example.test'),
  ('a2000000-0000-0000-0000-000000000002', 'poll-voter@example.test'),
  ('a3000000-0000-0000-0000-000000000003', 'poll-other@example.test'),
  ('a4000000-0000-0000-0000-000000000004', 'poll-revoked@example.test');

update public.profiles
set role = 'admin'
where id = 'a1000000-0000-0000-0000-000000000001';

update public.profiles
set access_status = 'revoked'
where id = 'a4000000-0000-0000-0000-000000000004';

insert into public.places (id, name, slug, country_code, created_by)
values (
  'a5000000-0000-0000-0000-000000000005',
  'Poll Fixture Nara',
  'poll-fixture-nara',
  'JP',
  'a1000000-0000-0000-0000-000000000001'
);

select throws_ok(
  $$select public.create_poll(
    'a1000000-0000-0000-0000-000000000001',
    'Where next?',
    '',
    null,
    array['Only one'],
    array[null]::uuid[]
  )$$,
  'P0001',
  'A poll needs between two and eight options',
  'poll creation requires at least two choices'
);

select lives_ok(
  $$select public.create_poll(
    'a1000000-0000-0000-0000-000000000001',
    'Where should David go next?',
    'Choose the next day trip.',
    now() + interval '1 day',
    array['Nara', 'Kobe', 'Himeji'],
    array[
      'a5000000-0000-0000-0000-000000000005',
      null,
      null
    ]::uuid[]
  )$$,
  'an administrator can create an open poll atomically'
);

select is(
  (select count(*) from public.polls where question = 'Where should David go next?'),
  1::bigint,
  'poll creation inserts one poll'
);

select is(
  (
    select count(*)
    from public.poll_options
    where poll_id = (
      select id from public.polls where question = 'Where should David go next?'
    )
  ),
  3::bigint,
  'poll creation inserts every ordered option'
);

select is(
  (
    select place_id
    from public.poll_options
    where label = 'Nara'
      and poll_id = (
        select id from public.polls where question = 'Where should David go next?'
      )
  ),
  'a5000000-0000-0000-0000-000000000005'::uuid,
  'an option can link to a curated place'
);

set local role anon;

select ok(
  not has_table_privilege('anon', 'public.polls', 'SELECT'),
  'anonymous users cannot read polls'
);

select ok(
  not has_function_privilege('anon', 'public.cast_poll_vote(uuid, uuid)', 'EXECUTE'),
  'anonymous users cannot invoke voting'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000002';

select is(
  (select count(*) from public.polls where question = 'Where should David go next?'),
  1::bigint,
  'an active visitor can read polls'
);

select is(
  (
    select count(*)
    from public.poll_options
    where poll_id = (
      select id from public.polls where question = 'Where should David go next?'
    )
  ),
  3::bigint,
  'an active visitor can read poll options'
);

select throws_ok(
  $$select * from public.get_poll_results(
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'P0001',
  'Vote before viewing poll results',
  'a visitor cannot reveal results before voting'
);

select lives_ok(
  $$select public.cast_poll_vote(
    (select id from public.polls where question = 'Where should David go next?'),
    (select id from public.poll_options where label = 'Nara')
  )$$,
  'an active visitor can cast a vote'
);

select is(
  (select count(*) from public.poll_votes),
  1::bigint,
  'a visitor can read their own single vote'
);

select results_eq(
  $$
    select options.label, results.vote_count
    from public.get_poll_results(
      (select id from public.polls where question = 'Where should David go next?')
    ) as results
    join public.poll_options as options on options.id = results.option_id
    order by options.position
  $$,
  $$ values ('Nara', 1::bigint), ('Kobe', 0::bigint), ('Himeji', 0::bigint) $$,
  'results are aggregate counts without voter identities'
);

select lives_ok(
  $$select public.cast_poll_vote(
    (select id from public.polls where question = 'Where should David go next?'),
    (select id from public.poll_options where label = 'Kobe')
  )$$,
  'a visitor can change their vote while the poll is open'
);

select is(
  (select count(*) from public.poll_votes),
  1::bigint,
  'changing a vote preserves the one-vote constraint'
);

select is(
  (select option_id from public.poll_votes),
  (select id from public.poll_options where label = 'Kobe'),
  'changing a vote replaces the selected option'
);

set local request.jwt.claim.sub = 'a3000000-0000-0000-0000-000000000003';

select is(
  (select count(*) from public.poll_votes),
  0::bigint,
  'visitors cannot read another account vote'
);

set local request.jwt.claim.sub = 'a4000000-0000-0000-0000-000000000004';

select is(
  (select count(*) from public.polls),
  0::bigint,
  'a revoked account cannot read polls'
);

select throws_ok(
  $$select public.cast_poll_vote(
    (select id from public.polls where question = 'Where should David go next?'),
    (select id from public.poll_options where label = 'Nara')
  )$$,
  'P0001',
  'An active account is required',
  'a revoked account cannot vote'
);

reset role;

select lives_ok(
  $$select public.close_poll(
    'a1000000-0000-0000-0000-000000000001',
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'the administrator can close an open poll'
);

set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000002';

select throws_ok(
  $$select public.cast_poll_vote(
    (select id from public.polls where question = 'Where should David go next?'),
    (select id from public.poll_options where label = 'Himeji')
  )$$,
  'P0001',
  'The poll is closed',
  'the database rejects vote changes after closure'
);

select ok(
  not has_function_privilege('authenticated', 'public.close_poll(uuid, uuid)', 'EXECUTE'),
  'visitors cannot close polls'
);

reset role;

select lives_ok(
  $$select public.archive_poll(
    'a1000000-0000-0000-0000-000000000001',
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'the administrator can archive a closed poll'
);

select is(
  (
    select state::text
    from public.polls
    where question = 'Where should David go next?'
  ),
  'archived',
  'archiving preserves the poll in a historical state'
);

set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-000000000001';

select is(
  (
    select sum(vote_count)
    from public.get_poll_results(
      (select id from public.polls where question = 'Where should David go next?')
    )
  ),
  1::numeric,
  'the administrator can always inspect aggregate results'
);

select is(
  (select count(*) from public.poll_votes),
  1::bigint,
  'the administrator can inspect all vote records'
);

reset role;

select ok(
  not has_function_privilege('authenticated', 'public.unarchive_poll(uuid, uuid)', 'EXECUTE'),
  'visitors cannot unarchive polls'
);
select ok(
  not has_function_privilege('anon', 'public.unarchive_poll(uuid, uuid)', 'EXECUTE'),
  'anonymous clients cannot unarchive polls'
);
select throws_ok(
  $$select public.unarchive_poll(
    'a2000000-0000-0000-0000-000000000002',
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'P0001',
  'An active administrator is required',
  'even privileged calls must identify an active administrator'
);
select lives_ok(
  $$select public.unarchive_poll(
    'a1000000-0000-0000-0000-000000000001',
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'the administrator can restore archived history'
);
select is(
  (select state::text from public.polls where question = 'Where should David go next?'),
  'open',
  'unarchiving reopens voting'
);
select is((select count(*) from public.poll_votes), 1::bigint, 'unarchiving retains every vote');
select ok(
  (select closes_at is null from public.polls where question = 'Where should David go next?'),
  'unarchiving clears an expired closing deadline'
);
select throws_ok(
  $$select public.unarchive_poll(
    'a1000000-0000-0000-0000-000000000001',
    (select id from public.polls where question = 'Where should David go next?')
  )$$,
  'P0001',
  'Only an archived poll can be restored',
  'unarchiving rejects an already current poll'
);

-- Both creations otherwise share the same transaction timestamp.
update public.polls set created_at = now() - interval '1 day';

select lives_ok(
  $$select public.create_poll('a1000000-0000-0000-0000-000000000001', 'Second switch poll', '', null, array['Tokyo', 'Osaka'], array[null, null]::uuid[])$$,
  'a second poll switches the current destination question'
);
select is(
  (select state::text from public.polls where question = 'Where should David go next?'),
  'archived',
  'creating a poll automatically archives the previous poll'
);
select throws_ok(
  $$select public.unarchive_poll('a1000000-0000-0000-0000-000000000001', (select id from public.polls where question = 'Where should David go next?'))$$,
  'P0001',
  'Only the latest poll can be restored',
  'older polls cannot be restored after a newer poll is created'
);
select results_eq(
  $$select question, state::text from public.polls order by question$$,
  $$values ('Second switch poll', 'open'), ('Where should David go next?', 'archived')$$,
  'the latest poll stays current and the older poll remains archived'
);

select * from finish();

rollback;
