import { describe, expect, it } from 'vitest';
import { buildTripRoutes, addTripRoutes, TRIP_ROUTE_LINE } from './trip-routes';
import { localBasemapStyle } from './basemap';
import type { HomeMapPlace, HomeMapTrip } from '@/lib/content/visitor-types';

const places: HomeMapPlace[] = ['Kyoto', 'Nara', 'Osaka'].map((name, i) => ({
  id: name,
  name,
  slug: name.toLowerCase(),
  countryCode: 'JP',
  region: null,
  summary: null,
  storyCount: 1,
  longitude: 135 + i,
  latitude: 35,
}));
const trip = (stops: string[]): HomeMapTrip => ({
  id: 'trip',
  title: 'Kansai',
  slug: 'kansai',
  stops,
});

describe('story trip routes', () => {
  it('follows section order, collapses adjacent repeats, and preserves a return to an earlier stop', () => {
    const data = buildTripRoutes(
      [trip(['Kyoto', 'Kyoto', 'Nara', 'Osaka', 'Kyoto'])],
      places,
    );
    expect(data.features[0].geometry.coordinates).toEqual([
      [135, 35],
      [136, 35],
      [137, 35],
      [135, 35],
    ]);
  });
  it('does not invent routes for missing coordinates or single-city stories', () => {
    expect(
      buildTripRoutes([trip(['Kyoto', 'unknown', 'Kyoto'])], places).features,
    ).toHaveLength(0);
    expect(
      buildTripRoutes([trip(['unknown', 'Nara', 'Osaka'])], places).features[0]
        .geometry.coordinates,
    ).toEqual([
      [136, 35],
      [137, 35],
    ]);
  });
  it('keeps routes below text labels, including on the offline geography fallback', () => {
    const style = localBasemapStyle();
    style.layers.push({ id: 'labels', type: 'symbol', source: 'countries' });
    addTripRoutes(style, [trip(['Kyoto', 'Nara', 'Osaka'])], places);
    expect(
      style.layers.findIndex((layer) => layer.id === TRIP_ROUTE_LINE),
    ).toBeLessThan(style.layers.findIndex((layer) => layer.id === 'labels'));
    expect(style.sources['story-trip-routes']).toMatchObject({
      type: 'geojson',
      data: { features: [{ properties: { tripId: 'trip' } }] },
    });
  });
});
