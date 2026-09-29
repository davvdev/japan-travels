begin;

select plan(20);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000001', 'access-admin@example.test'),
  ('20000000-0000-0000-0000-000000000002', 'access-visitor@example.test'),
  ('30000000-0000-0000-0000-000000000003', 'access-revoked@example.test');

update public.profiles
set role = 'admin'
where id = '10000000-0000-0000-0000-000000000001';

update public.profiles
set access_status = 'revoked'
where id = '30000000-0000-0000-0000-000000000003';

insert into public.invitations (email, auth_user_id, status, invited_by)
values (
  'access-visitor@example.test',
  '20000000-0000-0000-0000-000000000002',
  'accepted',
  '10000000-0000-0000-0000-000000000001'
);

insert into public.media_ingests (
  id,
  uploaded_by,
  original_filename,
  original_storage_path,
  declared_mime_type,
  size_bytes,
  exact_latitude,
  exact_longitude
)
values (
  '40000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000001',
  'nara.jpg',
  '10000000-0000-0000-0000-000000000001/40000000-0000-0000-0000-000000000004/original.jpg',
  'image/jpeg',
  2048,
  34.6851,
  135.8048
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

select ok(
  not has_table_privilege('anon', 'public.media_ingests', 'SELECT'),
  'anonymous visitors have no media-ingest access'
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

select is(
  (select count(*) from public.media_ingests),
  0::bigint,
  'active visitors cannot read temporary media metadata'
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

select ok(
  not has_table_privilege('authenticated', 'public.media_ingests', 'INSERT'),
  'visitors cannot create media-ingest records directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.media_ingests', 'UPDATE'),
  'visitors cannot alter media processing state or exact GPS'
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
  (
    select count(*)
    from public.profiles
    where id in (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000002',
      '30000000-0000-0000-0000-000000000003'
    )
  ),
  3::bigint,
  'the administrator can read all test profiles'
);

select is(
  (
    select count(*)
    from public.invitations
    where email = 'access-visitor@example.test'
  ),
  1::bigint,
  'the administrator can read the test invitation'
);

select is(
  (
    select count(*)
    from public.subscriptions
    where user_id in (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000002',
      '30000000-0000-0000-0000-000000000003'
    )
  ),
  3::bigint,
  'the administrator can read all test subscription states'
);

select is(
  (
    select count(*)
    from public.media_ingests
    where id = '40000000-0000-0000-0000-000000000004'
  ),
  1::bigint,
  'the administrator can review the test temporary media metadata'
);

select is(
  (select count(*) from storage.objects where bucket_id in ('media-originals', 'media-display')),
  0::bigint,
  'private storage reveals no objects without an explicit policy'
);

reset role;

select is(
  (
    select count(*)
    from storage.buckets
    where id in ('media-originals', 'media-display')
      and public = false
  ),
  2::bigint,
  'both media buckets remain private'
);

select * from finish();
rollback;
