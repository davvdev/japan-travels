import { describe, expect, it } from 'vitest';

import { parseYouTubeReference, youtubeEmbedUrl } from './youtube';

describe('parseYouTubeReference', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 0],
    ['https://youtu.be/dQw4w9WgXcQ?t=1m12s', 72],
    ['https://youtube.com/shorts/dQw4w9WgXcQ?start=7', 7],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 0],
    ['dQw4w9WgXcQ', 0],
  ])('reads %s', (value, startSeconds) => {
    expect(parseYouTubeReference(value)).toEqual({
      externalId: 'dQw4w9WgXcQ',
      startSeconds,
    });
  });

  it.each([
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=too-short',
    'not a URL',
  ])('rejects %s', (value) => {
    expect(parseYouTubeReference(value)).toBeNull();
  });
});

describe('youtubeEmbedUrl', () => {
  it('uses the privacy-enhanced embed host and start time', () => {
    expect(
      youtubeEmbedUrl({ externalId: 'dQw4w9WgXcQ', startSeconds: 42 }),
    ).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=42');
  });
});
