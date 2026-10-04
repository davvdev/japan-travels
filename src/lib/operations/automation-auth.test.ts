import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authorizeOperationsRequest } from './automation-auth';

const token = 'a'.repeat(64);
const request = (
  authorization?: string,
  url = 'https://journal.example.test/api/operations/run',
) =>
  new Request(url, {
    method: 'POST',
    headers: authorization ? { authorization } : {},
  });

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://journal.example.test');
  vi.stubEnv('OPERATIONS_TOKEN', token);
  vi.stubEnv('VERCEL_ENV', 'production');
});
afterEach(() => vi.unstubAllEnvs());

describe('daily job authentication', () => {
  it('requires an exact server-only bearer token', () => {
    expect(authorizeOperationsRequest(request(`Bearer ${token}`))).toBe(true);
    for (const header of [
      undefined,
      token,
      `Bearer ${'b'.repeat(64)}`,
      `Bearer ${token}extra`,
    ]) {
      expect(authorizeOperationsRequest(request(header))).toBe(false);
    }
  });
  it('fails closed with missing/short configuration, previews, wrong hosts or sibling routes', () => {
    for (const value of ['', 'short']) {
      vi.stubEnv('OPERATIONS_TOKEN', value);
      expect(authorizeOperationsRequest(request(`Bearer ${value}`))).toBe(
        false,
      );
    }
    vi.stubEnv('OPERATIONS_TOKEN', token);
    for (const url of [
      'https://other.example.test/api/operations/run',
      'https://journal.example.test/api/operations/run/other',
      'http://journal.example.test/api/operations/run',
    ]) {
      expect(authorizeOperationsRequest(request(`Bearer ${token}`, url))).toBe(
        false,
      );
    }
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(authorizeOperationsRequest(request(`Bearer ${token}`))).toBe(false);
  });
});
