import 'server-only';
import { cache } from 'react';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Tables } from '@/lib/supabase/database.types';

import type {
  HomeJournalData,
  VisitorMedia,
  VisitorPlaceDetail,
  VisitorPlaceReference,
  VisitorPlaceSummary,
  VisitorStory,
  VisitorStorySection,
  VisitorStorySummary,
} from './visitor-types';

type VisitorSupabase = Awaited<ReturnType<typeof createServerSupabaseClient>>;
type PostRow = Pick<
  Tables<'posts'>,
  | 'id'
  | 'title'
  | 'slug'
  | 'summary'
  | 'first_published_at'
  | 'trip_start'
  | 'trip_end'
>;
type PlaceRow = Pick<
  Tables<'places'>,
  | 'id'
  | 'name'
  | 'slug'
  | 'country_code'
  | 'region'
  | 'summary'
  | 'representative_latitude'
  | 'representative_longitude'
>;
type SectionRow = Pick<
  Tables<'post_sections'>,
  'id' | 'post_id' | 'place_id' | 'heading' | 'body' | 'position' | 'anchor'
>;
type MediaRow = Pick<
  Tables<'media'>,
  | 'id'
  | 'section_id'
  | 'kind'
  | 'position'
  | 'caption'
  | 'alt_text'
  | 'captured_at'
>;

function visitorReadError(message: string): never {
  throw new Error(message);
}

async function loadPublishedPosts(supabase: VisitorSupabase) {
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, title, slug, summary, first_published_at, trip_start, trip_end',
    )
    .eq('state', 'published')
    .not('first_published_at', 'is', null)
    .order('first_published_at', { ascending: false });

  if (error) {
    visitorReadError('The published journal could not be loaded.');
  }

  return data as PostRow[];
}

async function loadActivePlaces(supabase: VisitorSupabase, placeIds: string[]) {
  if (placeIds.length === 0) return new Map<string, PlaceRow>();

  const { data, error } = await supabase
    .from('places')
    .select(
      'id, name, slug, country_code, region, summary, representative_latitude, representative_longitude',
    )
    .in('id', [...new Set(placeIds)])
    .eq('active', true)
    .order('name');

  if (error) {
    visitorReadError('Published locations could not be loaded.');
  }

  return new Map(data.map((place) => [place.id, place as PlaceRow]));
}

function placeReference(place: PlaceRow): VisitorPlaceReference {
  return {
    id: place.id,
    name: place.name,
    slug: place.slug,
    countryCode: place.country_code,
    region: place.region,
  };
}

function storySummary(
  post: PostRow,
  sectionRows: Array<Pick<SectionRow, 'post_id' | 'place_id'>>,
  placeById: Map<string, PlaceRow>,
): VisitorStorySummary {
  if (!post.first_published_at) {
    visitorReadError('A published story is missing its publication date.');
  }

  const seenPlaces = new Set<string>();
  const places: VisitorPlaceReference[] = [];

  for (const section of sectionRows) {
    if (section.post_id !== post.id || !section.place_id) continue;
    const place = placeById.get(section.place_id);

    if (place && !seenPlaces.has(place.id)) {
      seenPlaces.add(place.id);
      places.push(placeReference(place));
    }
  }

  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    summary: post.summary,
    firstPublishedAt: post.first_published_at,
    tripStart: post.trip_start,
    tripEnd: post.trip_end,
    places,
  };
}

async function loadMediaBySection(
  supabase: VisitorSupabase,
  sections: SectionRow[],
) {
  const sectionIds = sections.map((section) => section.id);
  const mediaBySection = new Map<string, VisitorMedia[]>();

  if (sectionIds.length === 0) return mediaBySection;

  const { data: mediaData, error: mediaError } = await supabase
    .from('media')
    .select('id, section_id, kind, position, caption, alt_text, captured_at')
    .in('section_id', sectionIds)
    .order('position');

  if (mediaError) {
    visitorReadError('Published story media could not be loaded.');
  }

  const mediaRows = mediaData as MediaRow[];
  const mediaIds = mediaRows.map((item) => item.id);
  const photoByMedia = new Map<
    string,
    { mediaId: string; width: number; height: number }
  >();
  const videoByMedia = new Map<
    string,
    { externalId: string; startSeconds: number }
  >();

  if (mediaIds.length > 0) {
    const [photoResult, videoResult] = await Promise.all([
      supabase
        .from('photo_assets')
        .select('media_id, width, height')
        .in('media_id', mediaIds),
      supabase
        .from('video_assets')
        .select('media_id, external_id, start_seconds')
        .in('media_id', mediaIds),
    ]);

    if (photoResult.error || videoResult.error) {
      visitorReadError('Published story assets could not be loaded.');
    }

    for (const photo of photoResult.data) {
      photoByMedia.set(photo.media_id, {
        mediaId: photo.media_id,
        width: photo.width,
        height: photo.height,
      });
    }

    for (const video of videoResult.data) {
      videoByMedia.set(video.media_id, {
        externalId: video.external_id,
        startSeconds: video.start_seconds,
      });
    }
  }

  for (const item of mediaRows) {
    const collection = mediaBySection.get(item.section_id) ?? [];
    collection.push({
      id: item.id,
      kind: item.kind,
      position: item.position,
      caption: item.caption,
      altText: item.alt_text,
      capturedAt: item.captured_at,
      photo: photoByMedia.get(item.id) ?? null,
      video: videoByMedia.get(item.id) ?? null,
    });
    mediaBySection.set(item.section_id, collection);
  }

  return mediaBySection;
}

function storySection(
  section: SectionRow,
  placeById: Map<string, PlaceRow>,
  mediaBySection: Map<string, VisitorMedia[]>,
): VisitorStorySection {
  const place = section.place_id ? placeById.get(section.place_id) : null;

  return {
    id: section.id,
    heading: section.heading,
    body: section.body,
    position: section.position,
    anchor: section.anchor,
    place: place ? placeReference(place) : null,
    media: mediaBySection.get(section.id) ?? [],
  };
}

// React cache deduplicates only within this request's render. All reads still
// use the visitor's session and RLS, with no shared cache of journal content.
const loadPublishedJournalIndex = cache(async () => {
  const supabase = await createServerSupabaseClient();
  const posts = await loadPublishedPosts(supabase);
  type PublishedSection = Pick<SectionRow, 'post_id' | 'place_id' | 'position'>;
  const sectionsByPost = new Map<string, PublishedSection[]>();
  if (posts.length === 0) {
    return {
      posts,
      sections: [] as PublishedSection[],
      sectionsByPost,
      placeById: new Map<string, PlaceRow>(),
    };
  }

  const { data: sections, error } = await supabase
    .from('post_sections')
    .select('post_id, place_id, position')
    .in(
      'post_id',
      posts.map((post) => post.id),
    )
    .order('position');

  if (error) {
    visitorReadError('Published story locations could not be loaded.');
  }

  const placeById = await loadActivePlaces(
    supabase,
    sections.flatMap((section) => (section.place_id ? [section.place_id] : [])),
  );
  for (const section of sections) {
    const collection = sectionsByPost.get(section.post_id) ?? [];
    collection.push(section);
    sectionsByPost.set(section.post_id, collection);
  }
  return { posts, sections, sectionsByPost, placeById };
});

type PublishedJournalIndex = Awaited<
  ReturnType<typeof loadPublishedJournalIndex>
>;

function publishedStories({
  posts,
  sectionsByPost,
  placeById,
}: PublishedJournalIndex) {
  return posts.map((post) =>
    storySummary(post, sectionsByPost.get(post.id) ?? [], placeById),
  );
}

function publishedPlaces({
  sections,
  placeById,
}: PublishedJournalIndex): VisitorPlaceSummary[] {
  const postIdsByPlace = new Map<string, Set<string>>();

  for (const section of sections) {
    if (!section.place_id || !placeById.has(section.place_id)) continue;
    const postIds = postIdsByPlace.get(section.place_id) ?? new Set<string>();
    postIds.add(section.post_id);
    postIdsByPlace.set(section.place_id, postIds);
  }

  return [...placeById.values()].map((place) => ({
    ...placeReference(place),
    summary: place.summary,
    latitude: place.representative_latitude,
    longitude: place.representative_longitude,
    storyCount: postIdsByPlace.get(place.id)?.size ?? 0,
  }));
}

export async function listPublishedStories(): Promise<VisitorStorySummary[]> {
  return publishedStories(await loadPublishedJournalIndex());
}

export async function listPublishedPlaces(): Promise<VisitorPlaceSummary[]> {
  return publishedPlaces(await loadPublishedJournalIndex());
}

export async function getHomeJournalData(): Promise<HomeJournalData> {
  const index = await loadPublishedJournalIndex();
  const stories = publishedStories(index);
  const places = publishedPlaces(index);

  const trips: HomeJournalData['trips'] = [];
  if (stories.length) {
    const mappedIds = new Set(
      places
        .filter((place) => place.latitude !== null && place.longitude !== null)
        .map((place) => place.id),
    );
    for (const story of stories) {
      const stops: string[] = [];
      for (const section of index.sectionsByPost.get(story.id) ?? []) {
        if (!section.place_id || !mappedIds.has(section.place_id)) continue;
        if (stops.at(-1) !== section.place_id) stops.push(section.place_id);
      }
      if (new Set(stops).size >= 2)
        trips.push({
          id: story.id,
          title: story.title,
          slug: story.slug,
          stops,
        });
    }
  }

  return {
    trips,
    latestStory: stories[0] ?? null,
    places: places.flatMap((place) =>
      place.latitude === null || place.longitude === null
        ? []
        : [{ ...place, latitude: place.latitude, longitude: place.longitude }],
    ),
  };
}

export async function getPublishedStoryBySlug(
  slug: string,
): Promise<VisitorStory | null> {
  const supabase = await createServerSupabaseClient();
  const { data: post, error: postError } = await supabase
    .from('posts')
    .select(
      'id, title, slug, summary, first_published_at, trip_start, trip_end',
    )
    .eq('slug', slug)
    .eq('state', 'published')
    .not('first_published_at', 'is', null)
    .maybeSingle();

  if (postError) {
    visitorReadError('The published story could not be loaded.');
  }

  if (!post) return null;

  const { data: sectionData, error: sectionError } = await supabase
    .from('post_sections')
    .select('id, post_id, place_id, heading, body, position, anchor')
    .eq('post_id', post.id)
    .order('position');

  if (sectionError) {
    visitorReadError('The published story sections could not be loaded.');
  }

  const sections = sectionData as SectionRow[];
  const [placeById, mediaBySection] = await Promise.all([
    loadActivePlaces(
      supabase,
      sections.flatMap((section) =>
        section.place_id ? [section.place_id] : [],
      ),
    ),
    loadMediaBySection(supabase, sections),
  ]);

  return {
    post: storySummary(post as PostRow, sections, placeById),
    sections: sections.map((section) =>
      storySection(section, placeById, mediaBySection),
    ),
  };
}

export async function getPublishedPlaceBySlug(
  slug: string,
): Promise<VisitorPlaceDetail | null> {
  const supabase = await createServerSupabaseClient();
  const { data: placeData, error: placeError } = await supabase
    .from('places')
    .select(
      'id, name, slug, country_code, region, summary, representative_latitude, representative_longitude',
    )
    .eq('slug', slug)
    .eq('active', true)
    .maybeSingle();

  if (placeError) {
    visitorReadError('The location could not be loaded.');
  }

  if (!placeData) return null;

  const posts = await loadPublishedPosts(supabase);

  if (posts.length === 0) return null;

  const { data: targetSectionData, error: targetSectionError } = await supabase
    .from('post_sections')
    .select('id, post_id, place_id, heading, body, position, anchor')
    .eq('place_id', placeData.id)
    .in(
      'post_id',
      posts.map((post) => post.id),
    )
    .order('position');

  if (targetSectionError) {
    visitorReadError('The location stories could not be loaded.');
  }

  if (targetSectionData.length === 0) return null;

  const targetSections = targetSectionData as SectionRow[];
  const relevantPostIds = [
    ...new Set(targetSections.map((section) => section.post_id)),
  ];
  const relevantPosts = posts.filter((post) =>
    relevantPostIds.includes(post.id),
  );
  const { data: allSectionData, error: allSectionError } = await supabase
    .from('post_sections')
    .select('id, post_id, place_id, heading, body, position, anchor')
    .in('post_id', relevantPostIds)
    .order('position');

  if (allSectionError) {
    visitorReadError('Related story locations could not be loaded.');
  }

  const allSections = allSectionData as SectionRow[];
  const [placeById, mediaBySection] = await Promise.all([
    loadActivePlaces(
      supabase,
      allSections.flatMap((section) =>
        section.place_id ? [section.place_id] : [],
      ),
    ),
    loadMediaBySection(supabase, targetSections),
  ]);
  const storyById = new Map(
    relevantPosts.map((post) => [
      post.id,
      storySummary(post, allSections, placeById),
    ]),
  );

  const entries = targetSections
    .flatMap((section) => {
      const story = storyById.get(section.post_id);
      return story
        ? [
            {
              ...storySection(section, placeById, mediaBySection),
              story,
            },
          ]
        : [];
    })
    .sort((left, right) => {
      const dateOrder = right.story.firstPublishedAt.localeCompare(
        left.story.firstPublishedAt,
      );
      return dateOrder || left.position - right.position;
    });
  const place = placeData as PlaceRow;

  return {
    place: {
      ...placeReference(place),
      summary: place.summary,
      latitude: place.representative_latitude,
      longitude: place.representative_longitude,
      storyCount: relevantPosts.length,
    },
    entries,
  };
}
