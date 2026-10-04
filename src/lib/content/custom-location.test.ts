import { describe, expect, it } from 'vitest';
import { customLocationSchema } from './schemas';

const location = {
  postId: 'a1000000-0000-4000-8000-000000000001',
  sectionId: 'a2000000-0000-4000-8000-000000000002',
  name: '  Île-Bizard ',
  region: 'Québec',
  countryCode: 'ca',
  latitude: '45.5',
  longitude: '-73.9',
};

describe('custom city coordinates', () => {
  it('accepts worldwide names and normalizes country/coordinates', () => {
    expect(customLocationSchema.parse(location)).toMatchObject({
      name: 'Île-Bizard',
      countryCode: 'CA',
      latitude: 45.5,
      longitude: -73.9,
    });
  });
  it('never silently turns missing coordinates into a zero-position pin', () => {
    for (const value of ['', ' ', null, undefined, 'NaN', 'Infinity']) {
      expect(
        customLocationSchema.safeParse({ ...location, latitude: value })
          .success,
      ).toBe(false);
      expect(
        customLocationSchema.safeParse({ ...location, longitude: value })
          .success,
      ).toBe(false);
    }
  });
  it('rejects invalid ranges, names, country codes and section identifiers', () => {
    for (const override of [
      { latitude: '91' },
      { longitude: '-181' },
      { name: '' },
      { countryCode: 'Canada' },
      { sectionId: '../other' },
    ]) {
      expect(
        customLocationSchema.safeParse({ ...location, ...override }).success,
      ).toBe(false);
    }
    expect(
      customLocationSchema.safeParse({
        ...location,
        latitude: '0',
        longitude: '0',
      }).success,
    ).toBe(true);
  });
});
