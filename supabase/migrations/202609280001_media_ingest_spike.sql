create type public.media_ingest_state as enum (
  'awaiting_upload',
  'processing',
  'cleanup_pending',
  'ready',
  'failed'
);

create type public.city_suggestion_source as enum (
  'none',
  'local_catalog',
  'mapbox',
  'manual'
);

create table public.media_ingests (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references public.profiles (id) on delete cascade,
  original_filename text not null,
  original_storage_path text not null unique,
  declared_mime_type text not null,
  detected_format text,
  size_bytes bigint not null,
  checksum_sha256 text,
  width integer,
  height integer,
  captured_at timestamptz,
  captured_local_at text,
  capture_timezone text,
  exact_latitude double precision,
  exact_longitude double precision,
  suggested_city text,
  suggested_region text,
  suggested_country_code text,
  suggestion_source public.city_suggestion_source not null default 'none',
  suggestion_distance_km double precision,
  display_storage_path text unique,
  thumbnail_storage_path text unique,
  state public.media_ingest_state not null default 'awaiting_upload',
  attempt_count integer not null default 0,
  last_error_code text,
  last_error_message text,
  processed_at timestamptz,
  original_deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_ingests_filename_not_blank check (
    length(trim(original_filename)) between 1 and 255
  ),
  constraint media_ingests_storage_path_not_blank check (
    length(trim(original_storage_path)) > 0
  ),
  constraint media_ingests_size_range check (
    size_bytes between 1 and 31457280
  ),
  constraint media_ingests_attempt_count_nonnegative check (attempt_count >= 0),
  constraint media_ingests_dimensions_positive check (
    (width is null and height is null)
    or (width > 0 and height > 0)
  ),
  constraint media_ingests_coordinate_pair check (
    (exact_latitude is null and exact_longitude is null)
    or (
      exact_latitude between -90 and 90
      and exact_longitude between -180 and 180
    )
  ),
  constraint media_ingests_country_code check (
    suggested_country_code is null
    or suggested_country_code ~ '^[A-Z]{2}$'
  ),
  constraint media_ingests_checksum check (
    checksum_sha256 is null
    or checksum_sha256 ~ '^[a-f0-9]{64}$'
  ),
  constraint media_ingests_ready_is_sanitized check (
    state <> 'ready'
    or (
      display_storage_path is not null
      and thumbnail_storage_path is not null
      and checksum_sha256 is not null
      and original_deleted_at is not null
      and processed_at is not null
    )
  )
);

create trigger media_ingests_set_updated_at
before update on public.media_ingests
for each row execute function public.set_updated_at();

alter table public.media_ingests enable row level security;

create policy "administrators can read media ingests"
on public.media_ingests
for select
to authenticated
using (public.is_admin());

revoke all on public.media_ingests from anon, authenticated;
grant select on public.media_ingests to authenticated;
grant all on public.media_ingests to service_role;

update storage.buckets
set public = false,
    file_size_limit = 31457280,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
      'image/heic',
      'image/heif'
    ]
where id = 'media-originals';

update storage.buckets
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['image/webp']
where id = 'media-display';

comment on table public.media_ingests is
  'Temporary, administrator-only Phase 2 photo processing state. Exact GPS is removed when durable media records are created in Phase 3.';
comment on column public.media_ingests.exact_latitude is
  'Sensitive temporary metadata. Never include in visitor-facing DTOs or logs.';
comment on column public.media_ingests.exact_longitude is
  'Sensitive temporary metadata. Never include in visitor-facing DTOs or logs.';
