import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  signOut: vi.fn(),
  profile: vi.fn(),
  update: vi.fn(),
  limit: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: () => ({
    auth: { verifyOtp: mocks.verify, signOut: mocks.signOut },
  }),
}));
vi.mock('@/lib/operations/rate-limit', () => ({
  consumeRequestLimit: mocks.limit,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }),
      update: mocks.update,
    }),
  }),
}));

import ConfirmPage from './page';
import { confirmSignIn } from './actions';

function form() {
  const data = new FormData();
  data.set('token_hash', 'a'.repeat(64));
  data.set('type', 'invite');
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.limit.mockResolvedValue(true);
  mocks.verify.mockResolvedValue({
    data: { user: { id: 'visitor' } },
    error: null,
  });
  mocks.profile.mockResolvedValue({ data: { access_status: 'active' } });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({
    eq: () => ({ eq: async () => ({ error: null }) }),
  });
});

describe('scanner-safe email confirmation', () => {
  it('renders a manual confirmation without verifying or consuming a GET token', async () => {
    render(
      await ConfirmPage({
        searchParams: Promise.resolve({
          token_hash: 'a'.repeat(64),
          type: 'invite',
        }),
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Continue to Life in Japan' }),
    ).toBeVisible();
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('verifies the token only on deliberate POST and accepts an active invite', async () => {
    await expect(confirmSignIn(form())).rejects.toThrow('redirect:/');
    expect(mocks.verify).toHaveBeenCalledWith({
      token_hash: 'a'.repeat(64),
      type: 'invite',
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'accepted' }),
    );
  });
  it('signs out a revoked user even when the provider token is still valid', async () => {
    mocks.profile.mockResolvedValue({ data: { access_status: 'revoked' } });
    await expect(confirmSignIn(form())).rejects.toThrow(
      'redirect:/login?reason=access',
    );
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('fails closed if access cannot be established', async () => {
    mocks.profile.mockResolvedValue({
      data: null,
      error: { code: 'unavailable' },
    });
    await expect(confirmSignIn(form())).rejects.toThrow(
      'redirect:/login?reason=access',
    );
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
  it('rejects used or expired tokens without changing invitation status', async () => {
    mocks.verify.mockResolvedValue({
      data: { user: null },
      error: { code: 'otp_expired' },
    });
    await expect(confirmSignIn(form())).rejects.toThrow(
      'redirect:/login?error=expired-link',
    );
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('does not verify when the global attempt limit is reached', async () => {
    mocks.limit.mockResolvedValue(false);
    await expect(confirmSignIn(form())).rejects.toThrow(
      'redirect:/login?error=link-limited',
    );
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it('does not pass malformed inputs to the auth provider', async () => {
    const invalid = form();
    invalid.set('type', 'recovery');
    await expect(confirmSignIn(invalid)).rejects.toThrow(
      'redirect:/login?error=invalid-link',
    );
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
