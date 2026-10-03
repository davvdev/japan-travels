import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { createServerClient } = vi.hoisted(() => ({
  createServerClient: vi.fn(() => ({
    auth: { getClaims: vi.fn(async () => ({ data: null })) },
  })),
}));

vi.mock('@supabase/ssr', () => ({ createServerClient }));
vi.mock('./config', () => ({
  getSupabasePublicConfig: () => ({
    url: 'https://synthetic.supabase.co',
    publishableKey: 'synthetic-publishable-key',
  }),
}));

import { isPublicInformationRoute, updateSupabaseSession } from './proxy';

beforeEach(() => vi.clearAllMocks());

describe('public backup information boundaries', () => {
  it('allows only the two exact information paths', () => {
    expect(isPublicInformationRoute('/backup-info')).toBe(true);
    expect(isPublicInformationRoute('/privacy')).toBe(true);
    for (const path of [
      '/',
      '/journal',
      '/admin/posts',
      '/api/media/private-photo',
      '/backup-info/private-photo',
      '/privacy-admin',
      '/privacy/private-photo',
    ]) {
      expect(isPublicInformationRoute(path)).toBe(false);
    }
  });

  it.each(['/backup-info', '/privacy'])(
    'serves %s without creating an auth/database client',
    async (path) => {
      const response = await updateSupabaseSession(
        new NextRequest(`https://journal.test${path}`),
      );
      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('content-security-policy')).toContain(
        "'nonce-",
      );
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.get('x-robots-tag')).toContain('noindex');
      expect(createServerClient).not.toHaveBeenCalled();
    },
  );

  it.each(['/', '/journal', '/admin/posts', '/api/media/private-photo'])(
    'still redirects anonymous requests to %s to login',
    async (path) => {
      const response = await updateSupabaseSession(
        new NextRequest(`https://journal.test${path}`),
      );
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe(
        'https://journal.test/login',
      );
      expect(createServerClient).toHaveBeenCalledOnce();
    },
  );
});
