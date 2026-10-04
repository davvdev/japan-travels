import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ run: vi.fn(), log: vi.fn() }));
vi.mock('@/lib/operations/maintenance', () => ({
  runDailyOperations: mocks.run,
}));
vi.mock('@/lib/operations/log', () => ({ logOperationalEvent: mocks.log }));
import { POST } from './route';

const token = 'a'.repeat(64);
const request = (authorized = true) =>
  new Request('https://journal.example.test/api/operations/run', {
    method: 'POST',
    headers: authorized ? { authorization: `Bearer ${token}` } : {},
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('OPERATIONS_TOKEN', token);
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://journal.example.test');
  vi.stubEnv('VERCEL_ENV', 'production');
});
afterEach(() => vi.unstubAllEnvs());

describe('private machine-only operations endpoint', () => {
  it('rejects anonymous callers before reading data or sending emails', async () => {
    const response = await POST(request(false));
    expect(response.status).toBe(401);
    expect(mocks.run).not.toHaveBeenCalled();
    expect(response.headers.get('Cache-Control')).toContain('no-store');
  });
  it('reports successful work without queue contents', async () => {
    mocks.run.mockResolvedValue({ status: 'ok', skipped: false });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', skipped: false });
  });
  it('makes warnings fail the external health check', async () => {
    mocks.run.mockResolvedValue({ status: 'warning', skipped: false });
    expect((await POST(request())).status).toBe(503);
  });
  it('never echoes provider errors or credentials', async () => {
    mocks.run.mockRejectedValue(
      new Error('private-person@example.test SMTP secret'),
    );
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private-person');
    expect(mocks.log).toHaveBeenCalledWith('daily_operations_failed', {
      scope: 'health',
    });
  });
});
