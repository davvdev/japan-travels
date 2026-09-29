begin;

select plan(25);

insert into auth.users (id, email)
values
  ('11000000-0000-0000-0000-000000000001', 'publishing-admin@example.test'),
  ('22000000-0000-0000-0000-000000000002', 'publishing-visitor@example.test'),
  ('33000000-0000-0000-0000-000000000003', 'publishing-revoked@example.test');

update public.profiles
set role = 'admin'
where id = '11000000-0000-0000-0000-000000000001';

update public.profiles
set access_status = 'revoked'
where id = '33000000-0000-0000-0000-000000000003';

insert into public.places (
  id,
  name,
  slug,
  country_code,
  region,
  created_by
)
values
  (
    '44000000-0000-0000-0000-000000000004',
    'Publishing Fixture Nara',
    'publishing-fixture-nara',
    'JP',
    'Publishing Fixture',
    '11000000-0000-0000-0000-000000000001'
  ),
  (
    '44000000-0000-0000-0000-000000000005',
    'Publishing Fixture Hidden City',
    'publishing-fixture-hidden-city',
    'JP',
    'Test',
    '11000000-0000-0000-0000-000000000001'
  );

update public.places
set active = false
where id = '44000000-0000-0000-0000-000000000005';

insert into public.posts (
  id,
  title,
  slug,
  summary,
  state,
  first_published_at,
  created_by,
  updated_by
)
values
  (
    '55000000-0000-0000-0000-000000000005',
    'A published Nara day',
    'published-nara-day',
    'Visible to invited visitors.',
    'published',
    now(),
    '11000000-0000-0000-0000-000000000001',
    '11000000-0000-0000-0000-000000000001'
  ),
  (
    '55000000-0000-0000-0000-000000000006',
    'A private draft',
    'private-draft',
    'Only the administrator can see this.',
    'draft',
    null,
    '11000000-0000-0000-0000-000000000001',
    '11000000-0000-0000-0000-000000000001'
  );

insert into public.post_sections (
  id,
  post_id,
  place_id,
  heading,
  body,
  position,
  anchor
)
values
  (
    '66000000-0000-0000-0000-000000000006',
    '55000000-0000-0000-0000-000000000005',
    '44000000-0000-0000-0000-000000000004',
    'Morning in Nara',
    'A visible section.',
    0,
    'morning-in-nara'
  ),
  (
    '66000000-0000-0000-0000-000000000007',
    '55000000-0000-0000-0000-000000000006',
    null,
    'Draft section',
    'A private section.',
    0,
    'draft-section'
  );

insert into public.media (
  id,
  section_id,
  kind,
  position,
  alt_text
)
values
  (
    '77000000-0000-0000-0000-000000000007',
    '66000000-0000-0000-0000-000000000006',
    'video',
    0,
    'A short video from Nara'
  ),
  (
    '77000000-0000-0000-0000-000000000008',
    '66000000-0000-0000-0000-000000000007',
    'video',
    0,
    'A private draft video'
  );

insert into public.video_assets (media_id, provider, external_id)
values
  (
    '77000000-0000-0000-0000-000000000007',
    'youtube',
    'dQw4w9WgXcQ'
  ),
  (
    '77000000-0000-0000-0000-000000000008',
    'youtube',
    'aqz-KE-bpKQ'
  );

insert into public.publication_events (post_id, initiated_by)
values (
  '55000000-0000-0000-0000-000000000005',
  '11000000-0000-0000-0000-000000000001'
);

set local role anon;

select ok(
  not has_table_privilege('anon', 'public.places', 'SELECT'),
  'anonymous users have no place-table access'
);

select ok(
  not has_table_privilege('anon', 'public.posts', 'SELECT'),
  'anonymous users have no post-table access'
);

select ok(
  not has_table_privilege('anon', 'public.photo_assets', 'SELECT'),
  'anonymous users have no durable photo access'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '22000000-0000-0000-0000-000000000002';

select is(
  (
    select count(*)
    from public.places
    where id in (
      '44000000-0000-0000-0000-000000000004',
      '44000000-0000-0000-0000-000000000005'
    )
  ),
  1::bigint,
  'active visitors see only active places'
);

select is(
  (
    select count(*)
    from public.posts
    where id in (
      '55000000-0000-0000-0000-000000000005',
      '55000000-0000-0000-0000-000000000006'
    )
  ),
  1::bigint,
  'active visitors see only published posts'
);

select is(
  (
    select count(*)
    from public.post_sections
    where id in (
      '66000000-0000-0000-0000-000000000006',
      '66000000-0000-0000-0000-000000000007'
    )
  ),
  1::bigint,
  'active visitors see only sections from published posts'
);

select is(
  (
    select count(*)
    from public.media
    where id in (
      '77000000-0000-0000-0000-000000000007',
      '77000000-0000-0000-0000-000000000008'
    )
  ),
  1::bigint,
  'active visitors see only media from published posts'
);

select is(
  (
    select count(*)
    from public.video_assets
    where media_id in (
      '77000000-0000-0000-0000-000000000007',
      '77000000-0000-0000-0000-000000000008'
    )
  ),
  1::bigint,
  'active visitors see only video assets from published posts'
);

select is(
  (
    select count(*)
    from public.publication_events
    where post_id in (
      '55000000-0000-0000-0000-000000000005',
      '55000000-0000-0000-0000-000000000006'
    )
  ),
  0::bigint,
  'visitors cannot read the publication outbox'
);

select ok(
  not has_table_privilege('authenticated', 'public.posts', 'INSERT'),
  'visitors cannot create posts directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.places', 'UPDATE'),
  'visitors cannot edit curated places directly'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.publish_post(uuid, uuid)',
    'EXECUTE'
  ),
  'visitors cannot invoke the publication transition'
);

set local request.jwt.claim.sub = '33000000-0000-0000-0000-000000000003';

select is(
  (
    select count(*)
    from public.places
    where id in (
      '44000000-0000-0000-0000-000000000004',
      '44000000-0000-0000-0000-000000000005'
    )
  ),
  0::bigint,
  'revoked visitors cannot read places'
);

select is(
  (
    select count(*)
    from public.posts
    where id in (
      '55000000-0000-0000-0000-000000000005',
      '55000000-0000-0000-0000-000000000006'
    )
  ),
  0::bigint,
  'revoked visitors cannot read published posts'
);

set local request.jwt.claim.sub = '11000000-0000-0000-0000-000000000001';

select is(
  (
    select count(*)
    from public.places
    where id in (
      '44000000-0000-0000-0000-000000000004',
      '44000000-0000-0000-0000-000000000005'
    )
  ),
  2::bigint,
  'the administrator can read active and inactive places'
);

select is(
  (
    select count(*)
    from public.posts
    where id in (
      '55000000-0000-0000-0000-000000000005',
      '55000000-0000-0000-0000-000000000006'
    )
  ),
  2::bigint,
  'the administrator can read drafts and published posts'
);

select is(
  (
    select count(*)
    from public.publication_events
    where post_id in (
      '55000000-0000-0000-0000-000000000005',
      '55000000-0000-0000-0000-000000000006'
    )
  ),
  1::bigint,
  'the administrator can read publication events'
);

reset role;

insert into public.media_ingests (
  id,
  uploaded_by,
  original_filename,
  original_storage_path,
  declared_mime_type,
  size_bytes,
  checksum_sha256,
  width,
  height,
  exact_latitude,
  exact_longitude,
  display_storage_path,
  thumbnail_storage_path,
  state,
  processed_at,
  original_deleted_at
)
values (
  '88000000-0000-0000-0000-000000000008',
  '11000000-0000-0000-0000-000000000001',
  'nara-photo.jpg',
  'test/nara-photo/original.jpg',
  'image/jpeg',
  4096,
  repeat('a', 64),
  1600,
  1067,
  34.6851,
  135.8048,
  'test/nara-photo/display.webp',
  'test/nara-photo/thumbnail.webp',
  'ready',
  now(),
  now()
);

select lives_ok(
  $$select public.attach_ingest_photo(
    '11000000-0000-0000-0000-000000000001',
    '66000000-0000-0000-0000-000000000007',
    '88000000-0000-0000-0000-000000000008',
    'A caption',
    'Deer beneath trees in Nara'
  )$$,
  'a ready intake photo can be attached atomically'
);

select ok(
  (
    select attached_media_id is not null
      and consumed_at is not null
      and exact_latitude is null
      and exact_longitude is null
    from public.media_ingests
    where id = '88000000-0000-0000-0000-000000000008'
  ),
  'attaching a photo clears precise GPS and marks the intake item consumed'
);

select is(
  (
    select count(*)
    from public.photo_assets
    where ingest_id = '88000000-0000-0000-0000-000000000008'
  ),
  1::bigint,
  'attaching creates exactly one durable photo asset'
);

update public.media
set alt_text = 'A private video ready to publish'
where id = '77000000-0000-0000-0000-000000000008';

select is(
  public.publish_post(
    '11000000-0000-0000-0000-000000000001',
    '55000000-0000-0000-0000-000000000006'
  ),
  true,
  'the first successful publication is identified as first'
);

select lives_ok(
  $$select public.unpublish_post(
    '11000000-0000-0000-0000-000000000001',
    '55000000-0000-0000-0000-000000000006'
  )$$,
  'a published post can be unpublished'
);

select is(
  public.publish_post(
    '11000000-0000-0000-0000-000000000001',
    '55000000-0000-0000-0000-000000000006'
  ),
  false,
  'republishing is not treated as a first publication'
);

select is(
  (
    select count(*)
    from public.publication_events
    where post_id = '55000000-0000-0000-0000-000000000006'
  ),
  1::bigint,
  'first publication, unpublish, and republish create one event total'
);

delete from public.media
where id = (
  select attached_media_id
  from public.media_ingests
  where id = '88000000-0000-0000-0000-000000000008'
);

select ok(
  (
    select attached_media_id is null and consumed_at is null
    from public.media_ingests
    where id = '88000000-0000-0000-0000-000000000008'
  ),
  'removing a draft photo returns it to the intake pool without GPS'
);

select * from finish();
rollback;
