import { describe, expect, it } from 'vitest';
import { operationalRecord } from './log';

describe('privacy-safe operational records', () => {
  it('retains only explicit, bounded diagnostic fields', () => {
    const fields = {
      code: 'P0429',
      scope: 'vote' as const,
      durationMs: 15.4,
      email: 'private@example.com',
      token: 'secret',
      message: 'GPS/private story content',
    };
    const record = operationalRecord('request_error', fields);
    expect(record).toEqual({
      timestamp: expect.any(String),
      event: 'request_error',
      code: 'P0429',
      scope: 'vote',
      durationMs: 15,
    });
    expect(JSON.stringify(record)).not.toContain('private');
    expect(JSON.stringify(record)).not.toContain('secret');
  });
  it('rejects unsafe values even in allowed fields', () => {
    expect(
      operationalRecord('person@example.com', {
        code: 'email@example.com',
        digest: 'x'.repeat(81),
        durationMs: Infinity,
      }),
    ).toEqual({ timestamp: expect.any(String), event: 'invalid_event' });
  });
});
