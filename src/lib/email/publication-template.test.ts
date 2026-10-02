import { describe, expect, it } from 'vitest';

import { buildPublicationEmail } from './publication-template';

describe('buildPublicationEmail', () => {
  it('builds private journal links and escapes story-controlled HTML', () => {
    const message = buildPublicationEmail({
      postTitle: 'Nara <morning> & tea',
      storyUrl: 'https://example.test/journal/nara-morning',
      unsubscribeUrl: 'https://example.test/unsubscribe?token=signed',
    });

    expect(message.subject).toBe('New on David Abroad: Nara <morning> & tea');
    expect(message.html).toContain('Nara &lt;morning&gt; &amp; tea');
    expect(message.html).toContain(
      'href="https://example.test/journal/nara-morning"',
    );
    expect(message.text).toContain(
      'https://example.test/unsubscribe?token=signed',
    );
    expect(message.html).not.toContain('Nara <morning>');
  });
});
