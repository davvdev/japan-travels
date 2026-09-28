import { describe, expect, it } from 'vitest';

import {
  searchJapaneseCities,
  suggestNearestJapaneseCity,
} from './japan-city-catalog';

describe('the local Japan city catalog', () => {
  it('suggests Nara from nearby GPS coordinates', () => {
    const suggestion = suggestNearestJapaneseCity(34.6851, 135.8048);

    expect(suggestion).toMatchObject({
      name: 'Nara',
      region: 'Nara',
      countryCode: 'JP',
      source: 'local_catalog',
    });
    expect(suggestion?.distanceKm).toBeLessThan(0.1);
  });

  it('returns no automatic suggestion beyond the confidence radius', () => {
    expect(suggestNearestJapaneseCity(0, 0)).toBeNull();
  });

  it('supports a manual city search by city or prefecture', () => {
    expect(searchJapaneseCities('Kanagawa').map((city) => city.name)).toEqual([
      'Yokohama',
      'Hakone',
      'Kamakura',
    ]);
  });
});
