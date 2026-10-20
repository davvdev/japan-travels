import { describe, expect, it } from 'vitest';

import { buildPollEmail, buildPublicationEmail } from './publication-template';

describe('buildPublicationEmail', () => {
  it('builds private journal links and escapes story-controlled HTML', () => {
    const message = buildPublicationEmail({
      postTitle: 'Nara <morning> & tea',
      storyUrl: 'https://example.test/journal/nara-morning',
      unsubscribeUrl: 'https://example.test/unsubscribe?token=signed',
    });

    expect(message.subject).toBe('New on Life in Japan: Nara <morning> & tea');
    expect(message.html).toContain('Nara &lt;morning&gt; &amp; tea');
    expect(message.html).toContain(
      'href="https://example.test/journal/nara-morning"',
    );
    expect(message.text).toContain(
      'https://example.test/unsubscribe?token=signed',
    );
    expect(message.html).not.toContain('Nara <morning>');
    expect(message.html).toContain('background-color:#0b0c0e');
    expect(message.html).toContain('Unsubscribe');
    expect(message.html).toContain('A new journal entry has been published.');
    expect(message.html).not.toContain('private travel story');
    expect(message.html).not.toContain('token_hash');
  });

  it('builds a poll notification pointing to the homepage, not a login token', () => {
    const message = buildPollEmail({
      question: 'Nara <or> Tokyo?',
      pollUrl: 'https://journal.test',
      unsubscribeUrl: 'https://journal.test/unsubscribe?token=synthetic',
    });
    expect(message.subject).toBe('New poll on Life in Japan: Nara <or> Tokyo?');
    expect(message.html).toContain('Nara &lt;or&gt; Tokyo?');
    expect(message.html).toContain('href="https://journal.test"');
    expect(message.html).toContain('View poll');
    expect(message.html).not.toContain('NEW POLL');
    expect(message.html).not.toContain('NEW DESTINATION POLL');
    expect(message.text).toContain('https://journal.test/unsubscribe');
    expect(message.html).not.toContain('/auth/confirm');
  });

  it('removes newlines from subject headers', () => {
    expect(
      buildPollEmail({
        question: 'Nara\r\nBcc: other',
        pollUrl: 'https://journal.test',
        unsubscribeUrl: 'https://journal.test',
      }).subject,
    ).not.toMatch(/[\r\n]/);
  });
});
