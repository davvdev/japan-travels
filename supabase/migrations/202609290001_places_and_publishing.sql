create type public.post_state as enum ('draft', 'published', 'unpublished');
create type public.media_kind as enum ('photo', 'video');
create type public.video_provider as enum ('youtube');

create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  country_code text not null,
  region text,
  representative_latitude double precision,
  representative_longitude double precision,
  summary text,
  active boolean not null default true,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint places_name_not_blank check (length(trim(name)) between 1 and 100),
  constraint places_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and length(slug) <= 120
  ),
  constraint places_country_code check (country_code ~ '^[A-Z]{2}$'),
  constraint places_region_length check (
    region is null or length(trim(region)) between 1 and 100
  ),
  constraint places_coordinate_pair check (
    (representative_latitude is null and representative_longitude is null)
    or (
      representative_latitude between -90 and 90
      and representative_longitude between -180 and 180
    )
  )
);

create unique index places_normalized_identity_key
on public.places (
  country_code,
  lower(name),
  lower(coalesce(region, ''))
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text not null default '',
  state public.post_state not null default 'draft',
  trip_start date,
  trip_end date,
  first_published_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  updated_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_title_not_blank check (length(trim(title)) between 1 and 160),
  constraint posts_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and length(slug) <= 180
  ),
  constraint posts_summary_length check (length(summary) <= 500),
  constraint posts_trip_dates check (
    (trip_start is null and trip_end is null)
    or (trip_start is not null and trip_end is not null and trip_end >= trip_start)
  ),
  constraint posts_publication_state check (
    (state = 'draft' and first_published_at is null)
    or (state in ('published', 'unpublished') and first_published_at is not null)
  )
);

create table public.post_sections (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  place_id uuid references public.places (id) on delete restrict,
  heading text not null,
  body text not null default '',
  position integer not null,
  anchor text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint post_sections_heading_not_blank check (
    length(trim(heading)) between 1 and 160
  ),
  constraint post_sections_position_nonnegative check (position >= 0),
  constraint post_sections_anchor_format check (
    anchor ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and length(anchor) <= 120
  ),
  constraint post_sections_post_position_key unique (post_id, position)
    deferrable initially immediate,
  constraint post_sections_post_anchor_key unique (post_id, anchor)
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.post_sections (id) on delete cascade,
  kind public.media_kind not null,
  position integer not null,
  caption text,
  alt_text text not null default '',
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_position_nonnegative check (position >= 0),
  constraint media_caption_length check (caption is null or length(caption) <= 500),
  constraint media_alt_text_length check (length(alt_text) <= 500),
  constraint media_section_position_key unique (section_id, position)
    deferrable initially immediate
);

create table public.photo_assets (
  media_id uuid primary key references public.media (id) on delete cascade,
  ingest_id uuid not null unique references public.media_ingests (id) on delete restrict,
  display_storage_path text not null unique,
  thumbnail_storage_path text not null unique,
  width integer not null,
  height integer not null,
  checksum_sha256 text not null,
  created_at timestamptz not null default now(),
  constraint photo_assets_paths_not_blank check (
    length(trim(display_storage_path)) > 0
    and length(trim(thumbnail_storage_path)) > 0
  ),
  constraint photo_assets_dimensions_positive check (width > 0 and height > 0),
  constraint photo_assets_checksum check (checksum_sha256 ~ '^[a-f0-9]{64}$')
);

create table public.video_assets (
  media_id uuid primary key references public.media (id) on delete cascade,
  provider public.video_provider not null,
  external_id text not null,
  start_seconds integer not null default 0,
  thumbnail_url text,
  created_at timestamptz not null default now(),
  constraint video_assets_external_id check (
    provider <> 'youtube' or external_id ~ '^[A-Za-z0-9_-]{11}$'
  ),
  constraint video_assets_start_nonnegative check (start_seconds >= 0)
);

create table public.publication_events (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references public.posts (id) on delete cascade,
  initiated_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.media_ingests
add column attached_media_id uuid unique references public.media (id) on delete set null,
add column consumed_at timestamptz;

create trigger places_set_updated_at
before update on public.places
for each row execute function public.set_updated_at();

create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

create trigger post_sections_set_updated_at
before update on public.post_sections
for each row execute function public.set_updated_at();

create trigger media_set_updated_at
before update on public.media
for each row execute function public.set_updated_at();

create or replace function public.release_attached_ingest()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.media_ingests
  set attached_media_id = null,
      consumed_at = null
  where id = old.ingest_id;

  return old;
end;
$$;

create trigger photo_assets_release_ingest
before delete on public.photo_assets
for each row execute function public.release_attached_ingest();

create or replace function public.require_active_admin(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where id = p_actor_id
      and role = 'admin'
      and access_status = 'active'
  ) then
    raise exception 'An active administrator is required';
  end if;
end;
$$;

create or replace function public.attach_ingest_photo(
  p_actor_id uuid,
  p_section_id uuid,
  p_ingest_id uuid,
  p_caption text,
  p_alt_text text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  intake public.media_ingests%rowtype;
  new_media_id uuid;
  next_position integer;
begin
  perform public.require_active_admin(p_actor_id);

  if not exists (select 1 from public.post_sections where id = p_section_id) then
    raise exception 'The story section was not found';
  end if;

  select *
  into intake
  from public.media_ingests
  where id = p_ingest_id
    and uploaded_by = p_actor_id
  for update;

  if not found then
    raise exception 'The intake photo was not found';
  end if;

  if intake.state <> 'ready'
    or intake.attached_media_id is not null
    or intake.display_storage_path is null
    or intake.thumbnail_storage_path is null
    or intake.width is null
    or intake.height is null
    or intake.checksum_sha256 is null
  then
    raise exception 'The intake photo is not ready to attach';
  end if;

  select coalesce(max(position) + 1, 0)
  into next_position
  from public.media
  where section_id = p_section_id;

  insert into public.media (
    section_id,
    kind,
    position,
    caption,
    alt_text,
    captured_at
  ) values (
    p_section_id,
    'photo',
    next_position,
    nullif(trim(p_caption), ''),
    trim(p_alt_text),
    intake.captured_at
  )
  returning id into new_media_id;

  insert into public.photo_assets (
    media_id,
    ingest_id,
    display_storage_path,
    thumbnail_storage_path,
    width,
    height,
    checksum_sha256
  ) values (
    new_media_id,
    intake.id,
    intake.display_storage_path,
    intake.thumbnail_storage_path,
    intake.width,
    intake.height,
    intake.checksum_sha256
  );

  update public.media_ingests
  set attached_media_id = new_media_id,
      consumed_at = now(),
      exact_latitude = null,
      exact_longitude = null,
      suggestion_distance_km = null
  where id = intake.id;

  return new_media_id;
end;
$$;

create or replace function public.add_youtube_media(
  p_actor_id uuid,
  p_section_id uuid,
  p_external_id text,
  p_start_seconds integer,
  p_caption text,
  p_alt_text text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_media_id uuid;
  next_position integer;
begin
  perform public.require_active_admin(p_actor_id);

  if not exists (select 1 from public.post_sections where id = p_section_id) then
    raise exception 'The story section was not found';
  end if;

  if p_external_id !~ '^[A-Za-z0-9_-]{11}$' or p_start_seconds < 0 then
    raise exception 'The YouTube video details are invalid';
  end if;

  select coalesce(max(position) + 1, 0)
  into next_position
  from public.media
  where section_id = p_section_id;

  insert into public.media (
    section_id,
    kind,
    position,
    caption,
    alt_text
  ) values (
    p_section_id,
    'video',
    next_position,
    nullif(trim(p_caption), ''),
    trim(p_alt_text)
  )
  returning id into new_media_id;

  insert into public.video_assets (
    media_id,
    provider,
    external_id,
    start_seconds
  ) values (
    new_media_id,
    'youtube',
    p_external_id,
    p_start_seconds
  );

  return new_media_id;
end;
$$;

create or replace function public.move_post_section(
  p_actor_id uuid,
  p_section_id uuid,
  p_direction integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_section public.post_sections%rowtype;
  neighbor public.post_sections%rowtype;
begin
  perform public.require_active_admin(p_actor_id);

  if p_direction not in (-1, 1) then
    raise exception 'Direction must be -1 or 1';
  end if;

  select * into current_section
  from public.post_sections
  where id = p_section_id
  for update;

  if not found then
    raise exception 'The story section was not found';
  end if;

  if p_direction = -1 then
    select * into neighbor
    from public.post_sections
    where post_id = current_section.post_id
      and position < current_section.position
    order by position desc
    limit 1
    for update;
  else
    select * into neighbor
    from public.post_sections
    where post_id = current_section.post_id
      and position > current_section.position
    order by position asc
    limit 1
    for update;
  end if;

  if not found then
    return;
  end if;

  set constraints post_sections_post_position_key deferred;

  update public.post_sections
  set position = neighbor.position
  where id = current_section.id;

  update public.post_sections
  set position = current_section.position
  where id = neighbor.id;
end;
$$;

create or replace function public.move_section_media(
  p_actor_id uuid,
  p_media_id uuid,
  p_direction integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_media public.media%rowtype;
  neighbor public.media%rowtype;
begin
  perform public.require_active_admin(p_actor_id);

  if p_direction not in (-1, 1) then
    raise exception 'Direction must be -1 or 1';
  end if;

  select * into current_media
  from public.media
  where id = p_media_id
  for update;

  if not found then
    raise exception 'The media item was not found';
  end if;

  if p_direction = -1 then
    select * into neighbor
    from public.media
    where section_id = current_media.section_id
      and position < current_media.position
    order by position desc
    limit 1
    for update;
  else
    select * into neighbor
    from public.media
    where section_id = current_media.section_id
      and position > current_media.position
    order by position asc
    limit 1
    for update;
  end if;

  if not found then
    return;
  end if;

  set constraints media_section_position_key deferred;

  update public.media
  set position = neighbor.position
  where id = current_media.id;

  update public.media
  set position = current_media.position
  where id = neighbor.id;
end;
$$;

create or replace function public.publish_post(
  p_actor_id uuid,
  p_post_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  story public.posts%rowtype;
  is_first_publication boolean;
begin
  perform public.require_active_admin(p_actor_id);

  select * into story
  from public.posts
  where id = p_post_id
  for update;

  if not found then
    raise exception 'The story was not found';
  end if;

  if not exists (
    select 1 from public.post_sections where post_id = p_post_id
  ) then
    raise exception 'Add at least one story section before publishing';
  end if;

  if not exists (
    select 1
    from public.media m
    join public.post_sections s on s.id = m.section_id
    where s.post_id = p_post_id
  ) then
    raise exception 'Add at least one photo or video before publishing';
  end if;

  if exists (
    select 1
    from public.media m
    join public.post_sections s on s.id = m.section_id
    where s.post_id = p_post_id
      and length(trim(m.alt_text)) = 0
  ) then
    raise exception 'Every photo and video needs alt text before publishing';
  end if;

  if exists (
    select 1
    from public.media m
    join public.post_sections s on s.id = m.section_id
    left join public.photo_assets p on p.media_id = m.id
    where s.post_id = p_post_id
      and m.kind = 'photo'
      and p.media_id is null
  ) or exists (
    select 1
    from public.media m
    join public.post_sections s on s.id = m.section_id
    left join public.video_assets v on v.media_id = m.id
    where s.post_id = p_post_id
      and m.kind = 'video'
      and v.media_id is null
  ) then
    raise exception 'One or more media items are incomplete';
  end if;

  is_first_publication := story.first_published_at is null;

  update public.posts
  set state = 'published',
      first_published_at = coalesce(first_published_at, now()),
      updated_by = p_actor_id
  where id = p_post_id;

  if is_first_publication then
    insert into public.publication_events (post_id, initiated_by)
    values (p_post_id, p_actor_id)
    on conflict (post_id) do nothing;
  end if;

  return is_first_publication;
end;
$$;

create or replace function public.unpublish_post(
  p_actor_id uuid,
  p_post_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_admin(p_actor_id);

  update public.posts
  set state = 'unpublished',
      updated_by = p_actor_id
  where id = p_post_id
    and state = 'published';

  if not found then
    raise exception 'Only a published story can be unpublished';
  end if;
end;
$$;

alter table public.places enable row level security;
alter table public.posts enable row level security;
alter table public.post_sections enable row level security;
alter table public.media enable row level security;
alter table public.photo_assets enable row level security;
alter table public.video_assets enable row level security;
alter table public.publication_events enable row level security;

create policy "active users can read active places"
on public.places
for select
to authenticated
using ((active and public.is_active_user()) or public.is_admin());

create policy "active users can read published posts"
on public.posts
for select
to authenticated
using ((state = 'published' and public.is_active_user()) or public.is_admin());

create policy "active users can read published sections"
on public.post_sections
for select
to authenticated
using (
  public.is_admin()
  or (
    public.is_active_user()
    and exists (
      select 1
      from public.posts
      where posts.id = post_sections.post_id
        and posts.state = 'published'
    )
  )
);

create policy "active users can read published media"
on public.media
for select
to authenticated
using (
  public.is_admin()
  or (
    public.is_active_user()
    and exists (
      select 1
      from public.post_sections
      join public.posts on posts.id = post_sections.post_id
      where post_sections.id = media.section_id
        and posts.state = 'published'
    )
  )
);

create policy "active users can read published photo assets"
on public.photo_assets
for select
to authenticated
using (
  public.is_admin()
  or (
    public.is_active_user()
    and exists (
      select 1
      from public.media
      join public.post_sections on post_sections.id = media.section_id
      join public.posts on posts.id = post_sections.post_id
      where media.id = photo_assets.media_id
        and posts.state = 'published'
    )
  )
);

create policy "active users can read published video assets"
on public.video_assets
for select
to authenticated
using (
  public.is_admin()
  or (
    public.is_active_user()
    and exists (
      select 1
      from public.media
      join public.post_sections on post_sections.id = media.section_id
      join public.posts on posts.id = post_sections.post_id
      where media.id = video_assets.media_id
        and posts.state = 'published'
    )
  )
);

create policy "administrators can read publication events"
on public.publication_events
for select
to authenticated
using (public.is_admin());

revoke all on public.places from anon, authenticated;
revoke all on public.posts from anon, authenticated;
revoke all on public.post_sections from anon, authenticated;
revoke all on public.media from anon, authenticated;
revoke all on public.photo_assets from anon, authenticated;
revoke all on public.video_assets from anon, authenticated;
revoke all on public.publication_events from anon, authenticated;

grant select on public.places to authenticated;
grant select on public.posts to authenticated;
grant select on public.post_sections to authenticated;
grant select on public.media to authenticated;
grant select on public.photo_assets to authenticated;
grant select on public.video_assets to authenticated;
grant select on public.publication_events to authenticated;

grant all on public.places to service_role;
grant all on public.posts to service_role;
grant all on public.post_sections to service_role;
grant all on public.media to service_role;
grant all on public.photo_assets to service_role;
grant all on public.video_assets to service_role;
grant all on public.publication_events to service_role;

revoke all on function public.release_attached_ingest() from public;
revoke all on function public.require_active_admin(uuid) from public;
revoke all on function public.attach_ingest_photo(uuid, uuid, uuid, text, text) from public;
revoke all on function public.add_youtube_media(uuid, uuid, text, integer, text, text) from public;
revoke all on function public.move_post_section(uuid, uuid, integer) from public;
revoke all on function public.move_section_media(uuid, uuid, integer) from public;
revoke all on function public.publish_post(uuid, uuid) from public;
revoke all on function public.unpublish_post(uuid, uuid) from public;

grant execute on function public.require_active_admin(uuid) to service_role;
grant execute on function public.attach_ingest_photo(uuid, uuid, uuid, text, text) to service_role;
grant execute on function public.add_youtube_media(uuid, uuid, text, integer, text, text) to service_role;
grant execute on function public.move_post_section(uuid, uuid, integer) to service_role;
grant execute on function public.move_section_media(uuid, uuid, integer) to service_role;
grant execute on function public.publish_post(uuid, uuid) to service_role;
grant execute on function public.unpublish_post(uuid, uuid) to service_role;

comment on table public.places is
  'Administrator-curated city or municipality records used for map and story navigation.';
comment on table public.posts is
  'Chronological travel stories with draft, published, and unpublished states.';
comment on table public.post_sections is
  'Ordered story sections, optionally linked to a curated place and stable URL anchor.';
comment on table public.media is
  'Ordered photo and YouTube entries belonging to a story section.';
comment on table public.publication_events is
  'One durable outbox event per story first publication; later edits and republishes never duplicate it.';
comment on column public.media_ingests.attached_media_id is
  'The durable story media record using this sanitized intake item, when attached.';
comment on column public.media_ingests.consumed_at is
  'When the intake item became durable story media and its precise GPS was cleared.';
