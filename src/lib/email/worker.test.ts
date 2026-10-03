import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  createToken: vi.fn(),
  getAppUrl: vi.fn(() => 'https://journal.example.test'),
  rpc: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: mocks.createAdminClient,
}));
vi.mock('@/lib/supabase/config', () => ({ getAppUrl: mocks.getAppUrl }));
vi.mock('./unsubscribe-token', () => ({
  createUnsubscribeToken: mocks.createToken,
}));

import { processPublicationEmailQueue } from './worker';

describe('publication email queue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createAdminClient.mockReturnValue({ rpc: mocks.rpc });
    mocks.rpc.mockResolvedValue({ data: [], error: null });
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
});
