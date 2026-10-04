import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  lookup: vi.fn(),
  invite: vi.fn(),
  otp: vi.fn(),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({
    auth: {
      admin: { getUserById: mocks.lookup, inviteUserByEmail: mocks.invite },
    },
  }),
  createStatelessAuthClient: () => ({ auth: { signInWithOtp: mocks.otp } }),
}));
vi.mock('@/lib/supabase/config', () => ({
  getAppUrl: () => 'https://journal.example.test',
}));

import { accessEmailFailure, sendExistingAccountLink } from './access-email';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue({
    data: { user: { email: 'friend@example.test', email_confirmed_at: null } },
    error: null,
  });
  mocks.invite.mockResolvedValue({
    data: { user: { id: 'friend' } },
    error: null,
  });
  mocks.otp.mockResolvedValue({ error: null });
});

describe('invitation-only access email', () => {
  it('reissues an unaccepted invitation without using the disabled signup path', async () => {
    expect(
      (await sendExistingAccountLink('friend@example.test', 'friend')).error,
    ).toBeNull();
    expect(mocks.lookup).toHaveBeenCalledWith('friend');
    expect(mocks.invite).toHaveBeenCalledWith('friend@example.test', {
      redirectTo: 'https://journal.example.test/auth/confirm',
    });
    expect(mocks.otp).not.toHaveBeenCalled();
  });
  it('uses a normal no-signup link for an already confirmed account', async () => {
    mocks.lookup.mockResolvedValue({
      data: {
        user: {
          email: 'friend@example.test',
          email_confirmed_at: '2026-10-04T12:00:00Z',
        },
      },
      error: null,
    });
    await sendExistingAccountLink('friend@example.test', 'friend');
    expect(mocks.invite).not.toHaveBeenCalled();
    expect(mocks.otp).toHaveBeenCalledWith({
      email: 'friend@example.test',
      options: {
        shouldCreateUser: false,
        emailRedirectTo: 'https://journal.example.test/auth/confirm',
      },
    });
  });
  it('does not send to an address that no longer matches the invited account', async () => {
    expect(
      (await sendExistingAccountLink('other@example.test', 'friend')).error
        ?.code,
    ).toBe('account_unavailable');
    expect(mocks.invite).not.toHaveBeenCalled();
    expect(mocks.otp).not.toHaveBeenCalled();
  });
  it('does not invent an account if lookup fails', async () => {
    mocks.lookup.mockResolvedValue({
      data: { user: null },
      error: { code: 'user_not_found' },
    });
    expect(
      (await sendExistingAccountLink('friend@example.test', 'friend')).error
        ?.code,
    ).toBe('user_not_found');
    expect(mocks.invite).not.toHaveBeenCalled();
    expect(mocks.otp).not.toHaveBeenCalled();
  });
  it('preserves a provider failure for private, code-only diagnostics', async () => {
    mocks.invite.mockResolvedValue({
      error: { code: 'over_email_send_rate_limit' },
    });
    expect(
      (await sendExistingAccountLink('friend@example.test', 'friend')).error
        ?.code,
    ).toBe('over_email_send_rate_limit');
  });
  it.each(['over_email_send_rate_limit', 'over_request_rate_limit'])(
    'identifies a temporary sending limit: %s',
    (code) => {
      expect(accessEmailFailure(code)).toBe('send-limited');
    },
  );
  it.each(['email_provider_disabled', 'otp_disabled'])(
    'identifies a disabled email provider: %s',
    (code) => {
      expect(accessEmailFailure(code)).toBe('send-disabled');
    },
  );
  it('never includes raw provider errors or addresses in a result URL', () => {
    expect(accessEmailFailure('SMTP refused friend@example.test')).toBe(
      'send-failed',
    );
  });
});
