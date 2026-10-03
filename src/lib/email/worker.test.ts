import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  createToken: vi.fn(),
  getAppUrl: vi.fn(() => 'https://journal.example.test'),
  rpc: vi.fn(),
  send: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminClient,
}));
vi.mock('@/lib/supabase/config', () => ({ getAppUrl: mocks.getAppUrl }));
vi.mock('./unsubscribe-token', () => ({
  createUnsubscribeToken: mocks.createToken,
}));
vi.mock('./provider', async (importOriginal) => {
  const original = await importOriginal<typeof import('./provider')>();
  return { ...original, sendPublicationEmail: mocks.send };
});

import { processPublicationEmailQueue } from './worker';

describe('publication email queue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createAdminClient.mockReturnValue({
      rpc: mocks.rpc,
      from: () => ({ update: mocks.update }),
    });
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    mocks.createToken.mockReturnValue('synthetic-unsubscribe');
    mocks.send.mockResolvedValue({
      provider: 'smtp',
      providerMessageId: 'synthetic-message',
    });
    mocks.update.mockReturnValue({
      eq: () => ({ eq: async () => ({ error: null }) }),
    });
  });

  afterEach(() => vi.unstubAllEnvs());

  it('leaves the database and retries untouched while disabled', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'disabled');
    vi.stubEnv('UNSUBSCRIBE_SIGNING_SECRET', '');

    await expect(processPublicationEmailQueue()).resolves.toEqual({
      claimed: 0,
      failed: 0,
      sent: 0,
    });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.createToken).not.toHaveBeenCalled();
    expect(mocks.getAppUrl).not.toHaveBeenCalled();
  });

  it('still claims the queue for enabled delivery', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'mailpit');
    await expect(processPublicationEmailQueue(10)).resolves.toEqual({
      claimed: 0,
      failed: 0,
      sent: 0,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('claim_email_deliveries', {
      p_limit: 10,
    });
  });

  it('sends stories and polls to individual friends with unsubscribe headers', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'smtp');
    mocks.rpc.mockResolvedValue({
      data: [
        {
          id: 'story-email',
          recipient_user_id: 'friend-1',
          recipient_email: 'one@example.test',
          post_title: 'Nara',
          post_slug: 'nara',
          poll_id: null,
          attempt_count: 1,
        },
        {
          id: 'poll-email',
          recipient_user_id: 'friend-2',
          recipient_email: 'two@example.test',
          post_title: 'Where next?',
          post_slug: null,
          poll_id: 'poll-1',
          attempt_count: 1,
        },
      ],
      error: null,
    });
    await expect(processPublicationEmailQueue(50)).resolves.toEqual({
      claimed: 2,
      sent: 2,
      failed: 0,
    });
    const emails = mocks.send.mock.calls.map(([email]) => email);
    expect(emails[0].html).toContain(
      'https://journal.example.test/journal/nara',
    );
    expect(emails[1].subject).toContain('New poll');
    expect(emails[1].html).toContain('href="https://journal.example.test"');
    for (const email of emails) {
      expect(email.headers['List-Unsubscribe']).toContain(
        '/api/unsubscribe?token=',
      );
      expect(email.html).toContain('Unsubscribe');
      expect(email.html).not.toContain('/auth/confirm');
    }
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        state: 'sent',
        provider_message_id: 'smtp:synthetic-message',
      }),
    );
  });

  it('preserves failed deliveries for retry, with a terminal attempt limit', async () => {
    vi.stubEnv('EMAIL_TRANSPORT', 'smtp');
    mocks.send.mockRejectedValue(new Error('Sender unavailable'));
    mocks.rpc.mockResolvedValue({
      data: [
        {
          id: 'a',
          recipient_user_id: 'friend',
          recipient_email: 'one@example.test',
          post_title: 'Nara',
          post_slug: 'nara',
          poll_id: null,
          attempt_count: 1,
          next_attempt_at: 'old',
        },
        {
          id: 'b',
          recipient_user_id: 'friend',
          recipient_email: 'one@example.test',
          post_title: 'Nara',
          post_slug: 'nara',
          poll_id: null,
          attempt_count: 5,
          next_attempt_at: 'old',
        },
      ],
      error: null,
    });
    await expect(processPublicationEmailQueue()).resolves.toEqual({
      claimed: 2,
      sent: 0,
      failed: 2,
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'retry' }),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'failed', next_attempt_at: 'old' }),
    );
  });
});
