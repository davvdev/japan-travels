import { beforeEach, describe, expect, it, vi } from 'vitest';

const { from, rows, errors } = vi.hoisted(() => ({
  from: vi.fn(),
  rows: {} as Record<string, unknown[]>,
  errors: {} as Record<string, unknown>,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({ from }),
}));

import {
  getHomeJournalData,
  getPublishedStoryBySlug,
  listPublishedPlaces,
  listPublishedStories,
} from './visitor-dal';

function post(id: string) {
  return {
    id,
    title: id,
    slug: id,
    summary: null,
    first_published_at: '2026-10-01T00:00:00Z',
    trip_start: null,
    trip_end: null,
  };
}

function place(id: string, latitude: number | null = 35) {
  return {
    id,
    name: id,
    slug: id,
    country_code: 'JP',
    region: 'Japan',
    summary: null,
    representative_latitude: latitude,
    representative_longitude: 135,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(errors)) delete errors[key];
  rows.posts = [post('trip'), post('thoughts'), post('unmapped')];
  rows.places = [place('Kyoto'), place('Nara'), place('No coordinates', null)];
  rows.post_sections = [
    { post_id: 'trip', place_id: 'Kyoto', position: 0 },
    { post_id: 'thoughts', place_id: null, position: 0 },
    { post_id: 'unmapped', place_id: 'No coordinates', position: 0 },
    { post_id: 'trip', place_id: 'Kyoto', position: 1 },
    { post_id: 'trip', place_id: 'Nara', position: 2 },
    { post_id: 'trip', place_id: 'Kyoto', position: 3 },
    { post_id: 'trip', place_id: 'inactive', position: 4 },
  ];
  rows.media = [];
  from.mockImplementation((table: string) => {
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      not: vi.fn(() => query),
      in: vi.fn(() => query),
      order: vi.fn(() => query),
      maybeSingle: async () => ({
        data: rows[table]?.[0] ?? null,
        error: errors[table] ?? null,
      }),
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve({
          data: rows[table],
          error: errors[table] ?? null,
        }).then(resolve),
    };
    return query;
  });
});

describe('published journal data', () => {
  it('loads the home content with three reads while preserving return visits and counts', async () => {
    const home = await getHomeJournalData();
    expect(from.mock.calls.map(([table]) => table)).toEqual([
      'posts',
      'post_sections',
      'places',
    ]);
    expect(home.trips).toEqual([
      {
        id: 'trip',
        title: 'trip',
        slug: 'trip',
        stops: ['Kyoto', 'Nara', 'Kyoto'],
      },
    ]);
    expect(home.latestStory?.places.map(({ id }) => id)).toEqual([
      'Kyoto',
      'Nara',
    ]);
    expect(home.places.map(({ id, storyCount }) => [id, storyCount])).toEqual([
      ['Kyoto', 1],
      ['Nara', 1],
    ]);
  });

  it('keeps thoughts in the journal and unmapped places in the directory', async () => {
    const stories = await listPublishedStories();
    expect(stories.find(({ id }) => id === 'thoughts')?.places).toEqual([]);
    expect(stories.find(({ id }) => id === 'unmapped')?.places[0].id).toBe(
      'No coordinates',
    );
    const places = await listPublishedPlaces();
    expect(places.find(({ id }) => id === 'No coordinates')).toMatchObject({
      latitude: null,
      storyCount: 1,
    });
  });

  it('does not fetch sections or places for an empty journal', async () => {
    rows.posts = [];
    expect(await getHomeJournalData()).toEqual({
      trips: [],
      latestStory: null,
      places: [],
    });
    expect(from).toHaveBeenCalledOnce();
  });

  it.each(['posts', 'post_sections', 'places'])(
    'propagates a failed %s read',
    async (table) => {
      errors[table] = { message: 'Synthetic read failure' };
      await expect(getHomeJournalData()).rejects.toThrow();
    },
  );

  it('reads updated content on the next request instead of retaining a shared snapshot', async () => {
    await getHomeJournalData();
    rows.posts = [post('new thoughts')];
    rows.post_sections = [];
    expect((await getHomeJournalData()).latestStory?.title).toBe(
      'new thoughts',
    );
  });

  it('loads photos, video metadata and assetless captions together without dropping media', async () => {
    rows.posts = [post('trip')];
    rows.post_sections = [
      {
        id: 'section',
        post_id: 'trip',
        place_id: 'Kyoto',
        position: 0,
        heading: 'A walk',
        body: 'Words',
        anchor: 'a-walk',
      },
    ];
    rows.media = [
      {
        id: 'photo',
        section_id: 'section',
        kind: 'photo',
        position: 0,
        caption: 'A photo',
        alt_text: 'Trees',
        captured_at: null,
        photo_assets: { media_id: 'photo', width: 1200, height: 800 },
        video_assets: null,
      },
      {
        id: 'video',
        section_id: 'section',
        kind: 'video',
        position: 1,
        caption: null,
        alt_text: 'A video',
        captured_at: null,
        photo_assets: null,
        video_assets: { external_id: 'aqz-KE-bpKQ', start_seconds: 12 },
      },
      {
        id: 'missing',
        section_id: 'section',
        kind: 'photo',
        position: 2,
        caption: 'Keep this caption',
        alt_text: '',
        captured_at: null,
        photo_assets: null,
        video_assets: null,
      },
    ];
    const story = await getPublishedStoryBySlug('trip');
    expect(from.mock.calls.map(([table]) => table)).toEqual([
      'posts',
      'post_sections',
      'places',
      'media',
    ]);
    expect(story?.sections[0].media).toMatchObject([
      {
        id: 'photo',
        caption: 'A photo',
        photo: { mediaId: 'photo', width: 1200, height: 800 },
        video: null,
      },
      {
        id: 'video',
        photo: null,
        video: { externalId: 'aqz-KE-bpKQ', startSeconds: 12 },
      },
      { id: 'missing', caption: 'Keep this caption', photo: null, video: null },
    ]);
  });
});
