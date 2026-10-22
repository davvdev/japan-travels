import { beforeEach, describe, expect, it, vi } from 'vitest';

const { from, rows, errors } = vi.hoisted(() => ({
  from: vi.fn(),
  rows: {} as Record<string, unknown[]>,
  errors: {} as Record<string, unknown>,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({ from }),
}));

import { getPostEditorDTO, getPostPreviewDTO } from './admin-dal';
import { listAdminPolls } from '@/lib/polls/admin-dal';

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(rows)) delete rows[key];
  for (const key of Object.keys(errors)) delete errors[key];
  from.mockImplementation((table: string) => {
    const result = () => ({
      data: rows[table] ?? [],
      error: errors[table] ?? null,
    });
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      is: vi.fn(() => query),
      order: vi.fn(() => query),
      maybeSingle: async () => ({
        data: rows[table]?.[0] ?? null,
        error: errors[table] ?? null,
      }),
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve(result()).then(resolve),
    };
    return query;
  });
});

function story() {
  return {
    id: 'story',
    title: 'Story',
    state: 'draft',
    archived_at: null,
    post_sections: [
      {
        id: 'section',
        heading: 'Words',
        body: 'The complete story',
        position: 0,
        anchor: 'words',
        place_id: 'city',
        places: {
          id: 'city',
          name: 'Kyoto',
          slug: 'kyoto',
          country_code: 'JP',
          region: 'Kyoto',
        },
        media: [
          {
            id: 'photo',
            kind: 'photo',
            position: 0,
            caption: 'Photo caption',
            alt_text: 'A photograph',
            captured_at: null,
            photo_assets: { ingest_id: 'upload', width: 1200, height: 800 },
            video_assets: null,
          },
          {
            id: 'video',
            kind: 'video',
            position: 1,
            caption: 'Video caption',
            alt_text: 'A video',
            captured_at: null,
            photo_assets: null,
            video_assets: { external_id: 'aqz-KE-bpKQ', start_seconds: 12 },
          },
          {
            id: 'incomplete',
            kind: 'photo',
            position: 2,
            caption: 'Retain me',
            alt_text: '',
            captured_at: null,
            photo_assets: null,
            video_assets: null,
          },
        ],
      },
      {
        id: 'thoughts',
        heading: 'Thoughts',
        body: 'No location needed',
        position: 1,
        anchor: 'thoughts',
        place_id: null,
        places: null,
        media: [],
      },
    ],
  };
}

describe('admin read performance and complete content', () => {
  it('loads editor content, reusable photos and publication history in three parallel reads', async () => {
    rows.posts = [story()];
    rows.media_ingests = [
      {
        id: 'available',
        original_filename: 'photo.webp',
        captured_local_at: null,
        suggested_city: 'Tokyo',
        suggested_region: null,
        suggested_country_code: 'JP',
        suggestion_source: 'manual',
      },
    ];
    rows.publication_events = [{ created_at: '2026-10-01T00:00:00Z' }];
    const editor = await getPostEditorDTO('story');
    expect(from.mock.calls.map(([table]) => table)).toEqual([
      'posts',
      'media_ingests',
      'publication_events',
    ]);
    expect(editor?.sections).toHaveLength(2);
    expect(editor?.sections[0].place?.name).toBe('Kyoto');
    expect(editor?.sections[0].media).toMatchObject([
      {
        id: 'photo',
        caption: 'Photo caption',
        photo: { ingestId: 'upload', width: 1200, height: 800 },
        video: null,
      },
      {
        id: 'video',
        caption: 'Video caption',
        photo: null,
        video: { externalId: 'aqz-KE-bpKQ', startSeconds: 12 },
      },
      { id: 'incomplete', caption: 'Retain me', photo: null, video: null },
    ]);
    expect(editor?.sections[1]).toMatchObject({
      place: null,
      media: [],
      body: 'No location needed',
    });
    expect(editor?.availablePhotos[0]).toMatchObject({
      id: 'available',
      suggestedCity: 'Tokyo',
    });
    expect(editor?.publicationEventCreatedAt).toBe('2026-10-01T00:00:00Z');
    expect(editor?.post).not.toHaveProperty('post_sections');
  });

  it('loads a preview without the unused photo library and publication history', async () => {
    rows.posts = [story()];
    const preview = await getPostPreviewDTO('story');
    expect(from.mock.calls.map(([table]) => table)).toEqual(['posts']);
    expect(preview?.sections[0].media[1].video?.startSeconds).toBe(12);
    expect(preview).not.toHaveProperty('availablePhotos');
  });

  it('keeps missing stories missing and rejects failed nested content reads', async () => {
    expect(await getPostPreviewDTO('missing')).toBeNull();
    errors.posts = { message: 'read failed' };
    await expect(getPostEditorDTO('story')).rejects.toThrow(
      'The story editor could not be loaded.',
    );
  });

  it('loads poll options, linked places and accurate per-poll totals in one read', async () => {
    const option = (id: string, position: number) => ({
      id,
      label: id,
      position,
      places: null,
    });
    rows.polls = [
      {
        id: 'new',
        state: 'open',
        closes_at: null,
        poll_options: [
          option('second', 1),
          {
            ...option('first', 0),
            places: { id: 'city', name: 'Kyoto', slug: 'kyoto' },
          },
        ],
        poll_votes: [
          { option_id: 'first' },
          { option_id: 'first' },
          { option_id: 'second' },
        ],
      },
      {
        id: 'old',
        state: 'archived',
        closes_at: null,
        poll_options: [option('old-choice', 0), option('unvoted', 1)],
        poll_votes: [{ option_id: 'old-choice' }],
      },
      {
        id: 'empty',
        state: 'closed',
        closes_at: null,
        poll_options: [],
        poll_votes: [],
      },
    ];
    const polls = await listAdminPolls();
    expect(from.mock.calls.map(([table]) => table)).toEqual(['polls']);
    expect(polls.map((poll) => poll.totalVotes)).toEqual([3, 1, 0]);
    expect(polls[0].options).toMatchObject([
      { id: 'first', voteCount: 2, place: { name: 'Kyoto' } },
      { id: 'second', voteCount: 1, place: null },
    ]);
    expect(polls[1].options[1].voteCount).toBe(0);
    expect(polls[1].storedState).toBe('archived');
  });
});
