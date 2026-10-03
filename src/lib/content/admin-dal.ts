import 'server-only';

import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';
import { japanCityCatalog } from '@/lib/geocoding/japan-city-catalog';
import type { LocationSearchResult } from '@/lib/geocoding/location-search';

import { slugify } from './slug';
import type { YouTubeReference } from './youtube';

type PostRow = Tables<'posts'>;
type PlaceRow = Tables<'places'>;
type SectionRow = Tables<'post_sections'>;
type MediaRow = Tables<'media'>;

export class ContentAdminError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export type AdminPostSummary = Pick<
  PostRow,
  | 'id'
  | 'title'
  | 'slug'
  | 'summary'
  | 'state'
  | 'archived_at'
  | 'trip_start'
  | 'trip_end'
  | 'first_published_at'
  | 'updated_at'
>;

export type EditorMedia = Pick<
  MediaRow,
  'id' | 'kind' | 'position' | 'caption' | 'alt_text' | 'captured_at'
> & {
  photo: null | {
    ingestId: string;
    width: number;
    height: number;
  };
  video: null | YouTubeReference;
};

export type EditorSection = Pick<
  SectionRow,
  'id' | 'heading' | 'body' | 'position' | 'anchor' | 'place_id'
> & {
  place: null | Pick<
    PlaceRow,
    'id' | 'name' | 'slug' | 'country_code' | 'region'
  >;
  media: EditorMedia[];
};

export type AvailablePhoto = {
  id: string;
  originalFilename: string;
  capturedLocalAt: string | null;
  suggestedCity: string | null;
  suggestedRegion: string | null;
  suggestedCountryCode: string | null;
  suggestionSource: 'none' | 'local_catalog' | 'mapbox' | 'manual';
};

export type AdminPostEditor = {
  post: AdminPostSummary;
  sections: EditorSection[];
  availablePhotos: AvailablePhoto[];
  publicationEventCreatedAt: string | null;
};

function fail(code: string, message: string): never {
  throw new ContentAdminError(code, message);
}

export async function listAdminPosts(): Promise<AdminPostSummary[]> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('posts')
    .select(
      'id, title, slug, summary, state, archived_at, trip_start, trip_end, first_published_at, updated_at',
    )
    .order('updated_at', { ascending: false });

  if (error) {
    fail('posts-read-failed', 'The story list could not be loaded.');
  }

  return data;
}

async function allocatePostSlug(value: string) {
  const base = slugify(value);

  if (!base) {
    fail('invalid-slug', 'Enter an English title or a custom URL slug.');
  }

  const admin = createAdminSupabaseClient();

  for (let suffix = 1; suffix <= 100; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const { data, error } = await admin
      .from('posts')
      .select('id')
      .eq('slug', candidate)
      .maybeSingle();

    if (error) {
      fail('slug-check-failed', 'The story URL could not be checked.');
    }

    if (!data) {
      return candidate;
    }
  }

  fail('slug-unavailable', 'Choose a more specific story URL.');
}

export async function createPost(input: {
  actorId: string;
  title: string;
  requestedSlug: string;
}) {
  const admin = createAdminSupabaseClient();
  const slug = await allocatePostSlug(input.requestedSlug || input.title);
  const { data, error } = await admin
    .from('posts')
    .insert({
      title: input.title,
      slug,
      created_by: input.actorId,
      updated_by: input.actorId,
    })
    .select('id')
    .single();

  if (error) {
    fail('post-create-failed', 'The draft could not be created.');
  }

  return data.id;
}

async function requirePost(postId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('posts')
    .select('*')
    .eq('id', postId)
    .maybeSingle();

  if (error) {
    fail('post-read-failed', 'The story could not be loaded.');
  }

  if (!data) {
    fail('post-not-found', 'The story was not found.');
  }

  return data;
}

export async function updatePost(input: {
  actorId: string;
  postId: string;
  title: string;
  slug: string;
  summary: string;
  tripStart: string | null;
  tripEnd: string | null;
}) {
  await requirePost(input.postId);
  const admin = createAdminSupabaseClient();
  const { data: collision, error: collisionError } = await admin
    .from('posts')
    .select('id')
    .eq('slug', input.slug)
    .neq('id', input.postId)
    .maybeSingle();

  if (collisionError) {
    fail('slug-check-failed', 'The story URL could not be checked.');
  }

  if (collision) {
    fail('duplicate-slug', 'That story URL is already in use.');
  }

  const { error } = await admin
    .from('posts')
    .update({
      title: input.title,
      slug: input.slug,
      summary: input.summary,
      trip_start: input.tripStart,
      trip_end: input.tripEnd,
      updated_by: input.actorId,
    })
    .eq('id', input.postId);

  if (error) {
    fail('post-update-failed', 'The story details could not be saved.');
  }
}

type StoredLocationInput = Pick<
  LocationSearchResult,
  'name' | 'region' | 'countryCode'
> & {
  latitude: number | null;
  longitude: number | null;
};

async function allocatePlaceSlug(value: string, countryCode: string) {
  const admin = createAdminSupabaseClient();
  const base = slugify(value) || `${countryCode.toLowerCase()}-location`;

  for (let suffix = 1; suffix <= 100; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const { data, error } = await admin
      .from('places')
      .select('id')
      .eq('slug', candidate)
      .maybeSingle();

    if (error) {
      fail('place-check-failed', 'The city could not be checked.');
    }

    if (!data) return candidate;
  }

  fail('place-slug-unavailable', 'That city could not be given a unique URL.');
}

function sameText(left: string | null, right: string | null) {
  return (
    (left ?? '').trim().toLocaleLowerCase('en') ===
    (right ?? '').trim().toLocaleLowerCase('en')
  );
}

function normalizedRegion(value: string | null) {
  return (value ?? '')
    .trim()
    .toLocaleLowerCase('en')
    .replace(/\s+(prefecture|province|state|region)$/u, '')
    .replace(/[-\s](ken|fu|to|do)$/u, '');
}

async function matchingPlace(location: StoredLocationInput) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('places')
    .select('*')
    .eq('country_code', location.countryCode);

  if (error) {
    fail('place-check-failed', 'The city could not be checked.');
  }

  return (
    data.find(
      (place) =>
        sameText(place.name, location.name) &&
        normalizedRegion(place.region) === normalizedRegion(location.region),
    ) ?? null
  );
}

async function findOrCreatePlace(
  actorId: string,
  location: StoredLocationInput,
) {
  const admin = createAdminSupabaseClient();
  const existing = await matchingPlace(location);

  if (existing) {
    if (
      !existing.active ||
      (existing.representative_latitude === null &&
        location.latitude !== null &&
        location.longitude !== null)
    ) {
      const { error } = await admin
        .from('places')
        .update({
          active: true,
          representative_latitude:
            existing.representative_latitude ?? location.latitude,
          representative_longitude:
            existing.representative_longitude ?? location.longitude,
        })
        .eq('id', existing.id);

      if (error) fail('place-update-failed', 'The city could not be saved.');
    }

    return existing.id;
  }

  const slug = await allocatePlaceSlug(location.name, location.countryCode);
  const { data, error } = await admin
    .from('places')
    .insert({
      name: location.name,
      slug,
      country_code: location.countryCode,
      region: location.region || null,
      representative_latitude: location.latitude,
      representative_longitude: location.longitude,
      created_by: actorId,
    })
    .select('id')
    .single();

  if (error?.code === '23505') {
    const racedPlace = await matchingPlace(location);
    if (racedPlace) return racedPlace.id;
  }

  if (error) fail('place-create-failed', 'The city could not be saved.');
  return data.id;
}

export async function createSection(input: {
  postId: string;
  heading: string;
  anchor: string;
  body: string;
  placeId: string | null;
}) {
  await requirePost(input.postId);
  const admin = createAdminSupabaseClient();
  const { data: finalSection, error: positionError } = await admin
    .from('post_sections')
    .select('position')
    .eq('post_id', input.postId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (positionError) {
    fail('section-position-failed', 'The section order could not be read.');
  }

  const { error } = await admin.from('post_sections').insert({
    post_id: input.postId,
    heading: input.heading,
    anchor: input.anchor,
    body: input.body,
    place_id: input.placeId,
    position: (finalSection?.position ?? -1) + 1,
  });

  if (error?.code === '23505') {
    fail(
      'duplicate-anchor',
      'That section link is already used in this story.',
    );
  }

  if (error) {
    fail('section-create-failed', 'The story section could not be created.');
  }
}

async function requireSectionInPost(sectionId: string, postId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('post_sections')
    .select('id, post_id')
    .eq('id', sectionId)
    .eq('post_id', postId)
    .maybeSingle();

  if (error || !data) {
    fail('section-not-found', 'The story section was not found.');
  }
}

export async function updateSection(input: {
  sectionId: string;
  postId: string;
  heading: string;
  anchor: string;
  body: string;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('post_sections')
    .update({
      heading: input.heading,
      anchor: input.anchor,
      body: input.body,
    })
    .eq('id', input.sectionId)
    .eq('post_id', input.postId);

  if (error?.code === '23505') {
    fail(
      'duplicate-anchor',
      'That section link is already used in this story.',
    );
  }

  if (error) {
    fail('section-update-failed', 'The story section could not be saved.');
  }
}

export async function assignSectionLocation(input: {
  actorId: string;
  postId: string;
  sectionId: string;
  location: LocationSearchResult;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const placeId = await findOrCreatePlace(input.actorId, input.location);
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('post_sections')
    .update({ place_id: placeId })
    .eq('id', input.sectionId)
    .eq('post_id', input.postId);

  if (error) fail('section-location-failed', 'The city could not be assigned.');
}

export async function clearSectionLocation(input: {
  postId: string;
  sectionId: string;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('post_sections')
    .update({ place_id: null })
    .eq('id', input.sectionId)
    .eq('post_id', input.postId);

  if (error) fail('section-location-failed', 'The city could not be removed.');
}

async function allocateSectionAnchor(postId: string, value: string) {
  const admin = createAdminSupabaseClient();
  const base = slugify(value) || 'location';

  for (let suffix = 1; suffix <= 100; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const { data, error } = await admin
      .from('post_sections')
      .select('id')
      .eq('post_id', postId)
      .eq('anchor', candidate)
      .maybeSingle();

    if (error)
      fail('anchor-check-failed', 'The section link could not be checked.');
    if (!data) return candidate;
  }

  fail('anchor-unavailable', 'The section could not be given a unique link.');
}

export async function createSectionFromDetectedLocation(input: {
  actorId: string;
  postId: string;
  ingestId: string;
}) {
  await requirePost(input.postId);
  const admin = createAdminSupabaseClient();
  const { data: ingest, error } = await admin
    .from('media_ingests')
    .select(
      'id, state, attached_media_id, suggested_city, suggested_region, suggested_country_code',
    )
    .eq('id', input.ingestId)
    .eq('uploaded_by', input.actorId)
    .maybeSingle();

  if (
    error ||
    !ingest ||
    ingest.state !== 'ready' ||
    ingest.attached_media_id
  ) {
    fail(
      'photo-location-unavailable',
      'That photo suggestion is not available.',
    );
  }

  if (!ingest.suggested_city || !ingest.suggested_country_code) {
    fail(
      'photo-location-missing',
      'That photo does not have a city suggestion.',
    );
  }

  const catalogCity = japanCityCatalog.find(
    (city) =>
      sameText(city.name, ingest.suggested_city) &&
      city.countryCode === ingest.suggested_country_code,
  );
  const placeId = await findOrCreatePlace(input.actorId, {
    name: ingest.suggested_city,
    region: ingest.suggested_region ?? '',
    countryCode: ingest.suggested_country_code,
    latitude: catalogCity?.latitude ?? null,
    longitude: catalogCity?.longitude ?? null,
  });
  const { data: existingSection, error: sectionError } = await admin
    .from('post_sections')
    .select('id')
    .eq('post_id', input.postId)
    .eq('place_id', placeId)
    .limit(1)
    .maybeSingle();

  if (sectionError)
    fail('section-read-failed', 'Story sections could not be checked.');
  if (existingSection) {
    fail(
      'section-location-exists',
      'This story already has a section for that city.',
    );
  }

  await createSection({
    postId: input.postId,
    heading: ingest.suggested_city,
    anchor: await allocateSectionAnchor(input.postId, ingest.suggested_city),
    body: '',
    placeId,
  });
}

export async function removeSection(input: {
  postId: string;
  sectionId: string;
}) {
  const post = await requirePost(input.postId);

  if (post.state === 'published') {
    fail('unpublish-required', 'Archive this story before removing a section.');
  }

  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('post_sections')
    .delete()
    .eq('id', input.sectionId)
    .eq('post_id', input.postId);

  if (error) {
    fail('section-delete-failed', 'The story section could not be removed.');
  }
}

export async function moveSection(input: {
  actorId: string;
  postId: string;
  sectionId: string;
  direction: -1 | 1;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('move_post_section', {
    p_actor_id: input.actorId,
    p_section_id: input.sectionId,
    p_direction: input.direction,
  });

  if (error) {
    fail('section-move-failed', 'The story section could not be moved.');
  }
}

export async function attachPhoto(input: {
  actorId: string;
  postId: string;
  sectionId: string;
  ingestId: string;
  caption: string;
  altText: string;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('attach_ingest_photo', {
    p_actor_id: input.actorId,
    p_section_id: input.sectionId,
    p_ingest_id: input.ingestId,
    p_caption: input.caption,
    p_alt_text: input.altText,
  });

  if (error) {
    fail(
      'photo-attach-failed',
      'The photo could not be added to this section.',
    );
  }
}

export async function addYouTubeVideo(input: {
  actorId: string;
  postId: string;
  sectionId: string;
  reference: YouTubeReference;
  caption: string;
  altText: string;
}) {
  await requireSectionInPost(input.sectionId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('add_youtube_media', {
    p_actor_id: input.actorId,
    p_section_id: input.sectionId,
    p_external_id: input.reference.externalId,
    p_start_seconds: input.reference.startSeconds,
    p_caption: input.caption,
    p_alt_text: input.altText,
  });

  if (error) {
    fail('video-add-failed', 'The YouTube video could not be added.');
  }
}

async function requireMediaInPost(mediaId: string, postId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('media')
    .select('id, post_sections!inner(post_id)')
    .eq('id', mediaId)
    .eq('post_sections.post_id', postId)
    .maybeSingle();

  if (error || !data) {
    fail('media-not-found', 'The media item was not found in this story.');
  }
}

export async function updateMediaDetails(input: {
  postId: string;
  mediaId: string;
  caption: string;
  altText: string;
}) {
  const post = await requirePost(input.postId);
  await requireMediaInPost(input.mediaId, input.postId);

  if (post.state === 'published' && !input.altText) {
    fail(
      'alt-required',
      'Published photos and videos must keep their alt text.',
    );
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from('media')
    .update({
      caption: input.caption || null,
      alt_text: input.altText,
    })
    .eq('id', input.mediaId);

  if (error) {
    fail(
      'media-update-failed',
      'The photo or video details could not be saved.',
    );
  }
}

export async function moveMedia(input: {
  actorId: string;
  postId: string;
  mediaId: string;
  direction: -1 | 1;
}) {
  await requireMediaInPost(input.mediaId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('move_section_media', {
    p_actor_id: input.actorId,
    p_media_id: input.mediaId,
    p_direction: input.direction,
  });

  if (error) {
    fail('media-move-failed', 'The photo or video could not be moved.');
  }
}

export async function removeMedia(input: { postId: string; mediaId: string }) {
  const post = await requirePost(input.postId);

  if (post.state === 'published') {
    fail(
      'unpublish-required',
      'Archive this story before removing a photo or video.',
    );
  }

  await requireMediaInPost(input.mediaId, input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from('media').delete().eq('id', input.mediaId);

  if (error) {
    fail('media-delete-failed', 'The photo or video could not be removed.');
  }
}

export async function publishPost(input: { actorId: string; postId: string }) {
  const post = await requirePost(input.postId);
  if (post.archived_at)
    fail('unarchive-required', 'Restore this story before publishing.');
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.rpc('publish_post', {
    p_actor_id: input.actorId,
    p_post_id: input.postId,
  });

  if (error) {
    fail('publish-failed', error.message);
  }

  return data;
}

export async function unpublishPost(input: {
  actorId: string;
  postId: string;
}) {
  await requirePost(input.postId);
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc('unpublish_post', {
    p_actor_id: input.actorId,
    p_post_id: input.postId,
  });

  if (error) {
    fail('unpublish-failed', 'The story could not be unpublished.');
  }
}

export async function getPostEditorDTO(
  postId: string,
): Promise<AdminPostEditor | null> {
  const admin = createAdminSupabaseClient();
  const [postResult, sectionsResult, placesResult, photosResult, eventResult] =
    await Promise.all([
      admin
        .from('posts')
        .select(
          'id, title, slug, summary, state, archived_at, trip_start, trip_end, first_published_at, updated_at',
        )
        .eq('id', postId)
        .maybeSingle(),
      admin
        .from('post_sections')
        .select(
          'id, post_id, place_id, heading, body, position, anchor, created_at, updated_at',
        )
        .eq('post_id', postId)
        .order('position'),
      admin
        .from('places')
        .select(
          'id, name, slug, country_code, region, summary, active, updated_at',
        )
        .order('name'),
      admin
        .from('media_ingests')
        .select(
          'id, original_filename, captured_local_at, suggested_city, suggested_region, suggested_country_code, suggestion_source',
        )
        .eq('state', 'ready')
        .is('attached_media_id', null)
        .order('captured_at', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true }),
      admin
        .from('publication_events')
        .select('created_at')
        .eq('post_id', postId)
        .maybeSingle(),
    ]);

  if (postResult.error) {
    fail('post-read-failed', 'The story could not be loaded.');
  }

  if (!postResult.data) {
    return null;
  }

  if (
    sectionsResult.error ||
    placesResult.error ||
    photosResult.error ||
    eventResult.error
  ) {
    fail('editor-read-failed', 'The story editor could not be loaded.');
  }

  const sectionRows = sectionsResult.data;
  const sectionIds = sectionRows.map((section) => section.id);
  let mediaRows: MediaRow[] = [];

  if (sectionIds.length > 0) {
    const { data, error } = await admin
      .from('media')
      .select('*')
      .in('section_id', sectionIds)
      .order('position');

    if (error) {
      fail('media-read-failed', 'The story media could not be loaded.');
    }

    mediaRows = data;
  }

  const mediaIds = mediaRows.map((item) => item.id);
  const photoByMedia = new Map<
    string,
    { ingestId: string; width: number; height: number }
  >();
  const videoByMedia = new Map<string, YouTubeReference>();

  if (mediaIds.length > 0) {
    const [photoAssetResult, videoAssetResult] = await Promise.all([
      admin
        .from('photo_assets')
        .select('media_id, ingest_id, width, height')
        .in('media_id', mediaIds),
      admin
        .from('video_assets')
        .select('media_id, external_id, start_seconds')
        .in('media_id', mediaIds),
    ]);

    if (photoAssetResult.error || videoAssetResult.error) {
      fail('assets-read-failed', 'The story assets could not be loaded.');
    }

    for (const asset of photoAssetResult.data) {
      photoByMedia.set(asset.media_id, {
        ingestId: asset.ingest_id,
        width: asset.width,
        height: asset.height,
      });
    }

    for (const asset of videoAssetResult.data) {
      videoByMedia.set(asset.media_id, {
        externalId: asset.external_id,
        startSeconds: asset.start_seconds,
      });
    }
  }

  const placeById = new Map(
    placesResult.data.map((place) => [place.id, place]),
  );
  const mediaBySection = new Map<string, EditorMedia[]>();

  for (const item of mediaRows) {
    const collection = mediaBySection.get(item.section_id) ?? [];
    collection.push({
      id: item.id,
      kind: item.kind,
      position: item.position,
      caption: item.caption,
      alt_text: item.alt_text,
      captured_at: item.captured_at,
      photo: photoByMedia.get(item.id) ?? null,
      video: videoByMedia.get(item.id) ?? null,
    });
    mediaBySection.set(item.section_id, collection);
  }

  return {
    post: postResult.data,
    sections: sectionRows.map((section) => {
      const place = section.place_id
        ? (placeById.get(section.place_id) ?? null)
        : null;

      return {
        id: section.id,
        heading: section.heading,
        body: section.body,
        position: section.position,
        anchor: section.anchor,
        place_id: section.place_id,
        place: place
          ? {
              id: place.id,
              name: place.name,
              slug: place.slug,
              country_code: place.country_code,
              region: place.region,
            }
          : null,
        media: mediaBySection.get(section.id) ?? [],
      };
    }),
    availablePhotos: photosResult.data.map((photo) => ({
      id: photo.id,
      originalFilename: photo.original_filename,
      capturedLocalAt: photo.captured_local_at,
      suggestedCity: photo.suggested_city,
      suggestedRegion: photo.suggested_region,
      suggestedCountryCode: photo.suggested_country_code,
      suggestionSource: photo.suggestion_source,
    })),
    publicationEventCreatedAt: eventResult.data?.created_at ?? null,
  };
}

export async function getPostPreviewDTO(postId: string) {
  const editor = await getPostEditorDTO(postId);

  if (!editor) {
    return null;
  }

  return {
    post: editor.post,
    sections: editor.sections,
  };
}
