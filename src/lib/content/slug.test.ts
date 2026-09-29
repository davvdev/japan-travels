import { describe, expect, it } from 'vitest';

import { slugify } from './slug';

describe('slugify', () => {
  it('creates stable lowercase URL segments', () => {
    expect(slugify('Kyoto, Uji & Nara')).toBe('kyoto-uji-and-nara');
  });

  it('normalizes accented Latin characters', () => {
    expect(slugify('Montréal in Spring')).toBe('montreal-in-spring');
  });

  it('trims repeated separators', () => {
    expect(slugify('  A day -- in Nara!  ')).toBe('a-day-in-nara');
  });
});
