import { describe, expect, it } from 'vitest';

import { parseMapboxLocations, searchLocalLocations } from './location-search';

describe('location search', () => {
  it('finds a Japanese catalog city without an external provider', () => {
    expect(searchLocalLocations('nara')).toEqual([
      expect.objectContaining({
        name: 'Nara',
        region: 'Nara',
        countryCode: 'JP',
        source: 'local_catalog',
      }),
    ]);
  });

  it('converts Mapbox place results into the stored city shape', () => {
    expect(
      parseMapboxLocations({
        features: [
          {
            id: 'dXJuOm1ieHBsYzpBQkNE',
            properties: {
              mapbox_id: 'dXJuOm1ieHBsYzpBQkNE',
              name: 'Montréal',
              place_formatted: 'Quebec, Canada',
              coordinates: { longitude: -73.5673, latitude: 45.5017 },
              context: {
                region: { name: 'Quebec' },
                country: { country_code: 'ca' },
              },
            },
          },
        ],
      }),
    ).toEqual([
      {
        providerId: 'dXJuOm1ieHBsYzpBQkNE',
        source: 'mapbox',
        name: 'Montréal',
        region: 'Quebec',
        countryCode: 'CA',
        latitude: 45.5017,
        longitude: -73.5673,
        label: 'Montréal, Quebec, Canada',
      },
    ]);
  });

  it('ignores malformed provider results', () => {
    expect(parseMapboxLocations({ features: [{ properties: {} }] })).toEqual(
      [],
    );
  });
});
