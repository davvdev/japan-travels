import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createUnsubscribeToken,
  readUnsubscribeToken,
} from './unsubscribe-token';

const payload = {
  deliveryId: '10000000-0000-4000-8000-000000000001',
  userId: '20000000-0000-4000-8000-000000000002',
};

describe('unsubscribe tokens', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('round-trips a signed delivery and recipient identity', () => {
    vi.stubEnv(
      'UNSUBSCRIBE_SIGNING_SECRET',
      'a-local-test-secret-that-is-more-than-thirty-two-characters',
    );

    const token = createUnsubscribeToken(payload);

    expect(readUnsubscribeToken(token)).toEqual({ ...payload, version: 1 });
  });

  it('rejects a modified signature', () => {
    vi.stubEnv(
      'UNSUBSCRIBE_SIGNING_SECRET',
      'a-local-test-secret-that-is-more-than-thirty-two-characters',
    );

    const token = createUnsubscribeToken(payload);
    const replacement = token.endsWith('a') ? 'b' : 'a';

    expect(
      readUnsubscribeToken(`${token.slice(0, -1)}${replacement}`),
    ).toBeNull();
  });
});
