import { describe, expect, it } from 'vitest';

import { effectivePollState, pollResultPercentage } from './rules';

describe('poll rules', () => {
  const now = new Date('2026-09-29T18:00:00.000Z');

  it('keeps an open poll open before its deadline', () => {
    expect(effectivePollState('open', '2026-09-29T18:00:01.000Z', now)).toBe(
      'open',
    );
  });

  it('treats the exact closing time as closed', () => {
    expect(effectivePollState('open', '2026-09-29T18:00:00.000Z', now)).toBe(
      'closed',
    );
  });

  it('preserves an archived state regardless of its deadline', () => {
    expect(
      effectivePollState('archived', '2026-09-20T18:00:00.000Z', now),
    ).toBe('archived');
  });

  it('calculates rounded result shares and handles an empty poll', () => {
    expect(pollResultPercentage(2, 3)).toBe(67);
    expect(pollResultPercentage(0, 0)).toBe(0);
  });
});
