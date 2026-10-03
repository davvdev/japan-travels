import { afterEach, describe, expect, it, vi } from 'vitest';

import { isPublicationEmailEnabled, sendPublicationEmail } from './provider';

describe('publication email transport', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('recognizes explicitly disabled delivery', () => {
    vi.stubEnv('EMAIL_TRANSPORT', ' DISABLED ');
    expect(isPublicationEmailEnabled()).toBe(false);
  });

  it.each(['mailpit', 'resend', 'smtp'])(
    'keeps %s delivery enabled',
    (transport) => {
      vi.stubEnv('EMAIL_TRANSPORT', transport);
      expect(isPublicationEmailEnabled()).toBe(true);
    },
  );

  it('rejects unsupported transports', () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'typo');
    expect(isPublicationEmailEnabled).toThrow('EMAIL_TRANSPORT');
  });

  it('never contacts a provider or reports a fake send when disabled', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'disabled');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await expect(
      sendPublicationEmail({
        headers: {},
        html: '<p>Test</p>',
        idempotencyKey: 'test-delivery',
        subject: 'Test',
        text: 'Test',
        to: 'friend@example.test',
      }),
    ).rejects.toThrow('disabled');
    expect(fetch).not.toHaveBeenCalled();
  });
});
