import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  worker: vi.fn(),
  log: vi.fn(),
}));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('./worker', () => ({ processPublicationEmailQueue: mocks.worker }));
vi.mock('@/lib/operations/log', () => ({ logOperationalEvent: mocks.log }));

import { schedulePublicationEmails } from './schedule';

describe('post-response notification scheduling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.worker.mockResolvedValue({ claimed: 0, sent: 0, failed: 0 });
  });

  it('runs a 50-recipient queue only after the publishing response', async () => {
    schedulePublicationEmails();
    expect(mocks.worker).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.worker).toHaveBeenCalledWith(50);
  });

  it('does not undo a saved story or expose an error when delivery fails', async () => {
    mocks.worker.mockRejectedValue(new Error('synthetic-secret-in-error'));
    schedulePublicationEmails();
    await expect(mocks.after.mock.calls[0][0]()).resolves.toBeUndefined();
    expect(mocks.log).toHaveBeenCalledWith('notification_queue_failed');
  });
});
