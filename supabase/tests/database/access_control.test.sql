begin;

select plan(14);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000001', 'admin@example.test'),
  ('20000000-0000-0000-0000-000000000002', 'visitor@example.test'),
  ('30000000-0000-0000-0000-000000000003', 'revoked@example.test');

update public.profiles
set role = 'admin'
where id = '10000000-0000-0000-0000-000000000001';

update public.profiles
set access_status = 'revoked'
where id = '30000000-0000-0000-0000-000000000003';

insert into public.invitations (email, auth_user_id, status, invited_by)
values (
  'visitor@example.test',
  '20000000-0000-0000-0000-000000000002',
  'accepted',
  '10000000-0000-0000-0000-000000000001'
);

set local role anon;

select ok(
  not has_table_privilege('anon', 'public.profiles', 'SELECT'),
  'anonymous visitors have no profile-table access'
);

select ok(
  not has_table_privilege('anon', 'public.invitations', 'SELECT'),
  'anonymous visitors have no invitation-table access'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-0000-0000-000000000002';

select is(
  (select count(*) from public.profiles),
  1::bigint,
  'active visitors can read only their profile'
);

select is(
  (select count(*) from public.invitations),
  0::bigint,
  'active visitors cannot read invitation records'
);

select is(
  (select count(*) from public.subscriptions),
  1::bigint,
  'active visitors can read only their subscription'
);

select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'UPDATE'),
  'visitors cannot update their role or access state'
);

select ok(
  not has_table_privilege('authenticated', 'public.invitations', 'INSERT'),
  'visitors cannot create invitations'
);

select ok(
  not has_table_privilege('authenticated', 'public.subscriptions', 'UPDATE'),
  'subscription mutation remains server-controlled in phase 1'
);

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000003';

select is(
  (select count(*) from public.profiles),
  0::bigint,
  'revoked visitors cannot read their profile'
);

select is(
  (select count(*) from public.subscriptions),
  0::bigint,
  'revoked visitors cannot read their subscription'
);

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';

select is(
  (select count(*) from public.profiles),
  3::bigint,
  'the administrator can read all profiles'
);

select is(
  (select count(*) from public.invitations),
  1::bigint,
  'the administrator can read invitations'
);

select is(
  (select count(*) from public.subscriptions),
  3::bigint,
  'the administrator can read all subscription states'
);

select is(
  (select count(*) from storage.objects where bucket_id in ('media-originals', 'media-display')),
  0::bigint,
  'private storage reveals no objects without an explicit policy'
);

select * from finish();
rollback;
