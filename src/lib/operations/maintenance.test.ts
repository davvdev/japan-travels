import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  update: vi.fn(),
  finish: vi.fn(),
  queue: vi.fn(),
  send: vi.fn(),
  enabled: vi.fn(),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({ rpc: mocks.rpc, from: mocks.from }),
}));
vi.mock('@/lib/email/worker', () => ({
  processPublicationEmailQueue: mocks.queue,
}));
vi.mock('@/lib/email/provider', () => ({
  isPublicationEmailEnabled: mocks.enabled,
  sendPublicationEmail: mocks.send,
}));
vi.mock('@/lib/supabase/config', () => ({
  getAppUrl: () => 'https://journal.example.test',
}));
import { operationsWarnings, runDailyOperations } from './maintenance';

const metrics = {
  databaseBytes: 20_000,
  storageBytes: 10_000,
  cleanupPending: 0,
  failedEmails: 0,
  dueEmails: 0,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockImplementation(async (name) => ({
    data: name === 'claim_operations_run' ? true : metrics,
    error: null,
  }));
  mocks.queue.mockResolvedValue({ claimed: 0, failed: 0, sent: 0 });
  mocks.enabled.mockReturnValue(true);
  mocks.send.mockResolvedValue({
    provider: 'smtp',
    providerMessageId: 'synthetic',
  });
  mocks.finish.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: mocks.finish });
  mocks.from.mockReturnValue({ update: mocks.update });
  vi.stubEnv('ADMIN_EMAIL', 'owner@example.test');
});
afterEach(() => vi.unstubAllEnvs());

describe('daily email and storage maintenance', () => {
  it('uses conservative quota warnings and alerts for stalled cleanup/delivery', () => {
    expect(operationsWarnings(metrics)).toEqual([]);
    expect(
      operationsWarnings({
        ...metrics,
        databaseBytes: 401 * 1024 * 1024,
        storageBytes: 801 * 1024 * 1024,
        cleanupPending: 1,
        failedEmails: 1,
        dueEmails: 1,
      }),
    ).toHaveLength(5);
  });
  it('automatically processes due deliveries and persists aggregate results', async () => {
    await expect(runDailyOperations()).resolves.toEqual({
      status: 'ok',
      skipped: false,
    });
    expect(mocks.queue).toHaveBeenCalledWith(50);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        state: 'ok',
        summary: expect.objectContaining({ storageBytes: 10000 }),
      }),
    );
  });
  it('does not repeat emails or alerts after a completed daily lease', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    mocks.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: { state: 'ok', finished_at: 'done' },
            error: null,
          }),
        }),
      }),
    });
    await expect(runDailyOperations()).resolves.toEqual({
      status: 'ok',
      skipped: true,
    });
    expect(mocks.queue).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('stops safely if the database lease cannot be obtained', async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: 'private provider details' },
    });
    await expect(runDailyOperations()).rejects.toThrow(
      'Daily operational lease unavailable.',
    );
    expect(mocks.queue).not.toHaveBeenCalled();
  });

  it('alerts only the owner with fixed explanations rather than user content', async () => {
    mocks.rpc.mockImplementation(async (name) => ({
      data:
        name === 'claim_operations_run'
          ? true
          : { ...metrics, storageBytes: 850 * 1024 * 1024 },
      error: null,
    }));
    await expect(runDailyOperations()).resolves.toEqual({
      status: 'warning',
      skipped: false,
    });
    const email = mocks.send.mock.calls[0][0];
    expect(email.to).toBe('owner@example.test');
    expect(email.subject).toBe('Life in Japan: attention needed');
    expect(email.html).toContain('Photo storage is approaching');
    expect(email.html).not.toContain('owner@example.test');
    expect(email.html).not.toContain('recipient_user_id');
    expect(email).not.toHaveProperty('cc');
    expect(email).not.toHaveProperty('bcc');
  });

  it('leaves an alert-delivery failure retryable instead of reporting success', async () => {
    mocks.rpc.mockImplementation(async (name) => ({
      data:
        name === 'claim_operations_run'
          ? true
          : { ...metrics, cleanupPending: 1 },
      error: null,
    }));
    mocks.send.mockRejectedValue(new Error('Sender unavailable'));
    await expect(runDailyOperations()).rejects.toThrow();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
