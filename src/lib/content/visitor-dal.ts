import 'server-only';

import { createServerSupabaseClient } from '@/lib/supabase/server';

import type { HomeJournalData } from './visitor-types';

export async function getHomeJournalData(): Promise<HomeJournalData> {
  const supabase = await createServerSupabaseClient();
  const { data: posts, error: postsError } = await supabase
    .from('posts')
    .select(
      'id, title, slug, summary, first_published_at, trip_start, trip_end',
    )
    .eq('state', 'published')
    .not('first_published_at', 'is', null)
    .order('first_published_at', { ascending: false });

  if (postsError) {
    throw new Error('The published journal could not be loaded.');
  }

  const latestPost = posts[0] ?? null;
  const latestStory =
    latestPost && latestPost.first_published_at
      ? {
          id: latestPost.id,
          title: latestPost.title,
          slug: latestPost.slug,
          summary: latestPost.summary,
          firstPublishedAt: latestPost.first_published_at,
          tripStart: latestPost.trip_start,
          tripEnd: latestPost.trip_end,
        }
      : null;

  if (posts.length === 0) {
    return { latestStory, places: [] };
  }

  const { data: sections, error: sectionsError } = await supabase
    .from('post_sections')
    .select('place_id')
    .in(
      'post_id',
      posts.map((post) => post.id),
    )
    .not('place_id', 'is', null);

  if (sectionsError) {
    throw new Error('Published story locations could not be loaded.');
  }

  const placeIds = [
    ...new Set(
      sections
        .map((section) => section.place_id)
        .filter((placeId): placeId is string => Boolean(placeId)),
    ),
  ];

  if (placeIds.length === 0) {
    return { latestStory, places: [] };
  }

  const { data: places, error: placesError } = await supabase
    .from('places')
    .select(
      'id, name, slug, region, representative_latitude, representative_longitude',
    )
    .in('id', placeIds)
    .eq('active', true)
    .eq('country_code', 'JP')
    .order('name');

  if (placesError) {
    throw new Error('Published locations could not be loaded.');
  }

  return {
    latestStory,
    places: places.flatMap((place) => {
      if (
        place.representative_latitude === null ||
        place.representative_longitude === null
      ) {
        return [];
      }

      return [
        {
          id: place.id,
          name: place.name,
          slug: place.slug,
          region: place.region,
          latitude: place.representative_latitude,
          longitude: place.representative_longitude,
        },
      ];
    }),
  };
}
