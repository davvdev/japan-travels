import { readFileSync } from 'node:fs';
import { describe, expect, it, vi, afterEach } from 'vitest';
import type { FeatureCollection } from 'geojson';
import type { HomeMapPlace } from '@/lib/content/visitor-types';
import { japanCityCatalog } from '@/lib/geocoding/japan-city-catalog';
import {
  addVisitedCityAreas,
  boundaryContains,
  buildVisitedCityAreas,
  loadCityBoundaries,
  VISITED_CITY_FILL,
  type CityBoundary,
} from './city-areas';
import { localBasemapStyle } from './basemap';

function place(
  name: string,
  overrides: Partial<HomeMapPlace> = {},
): HomeMapPlace {
  const city = japanCityCatalog.find((city) => city.name === name)!;
  return {
    ...city,
    id: name,
    slug: name.toLowerCase(),
    summary: null,
    storyCount: 1,
    ...overrides,
  };
}
function localGeography() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync(`public${path}`, 'utf8')),
    })),
  );
}
afterEach(() => vi.unstubAllGlobals());

describe('visited municipal areas', () => {
  it('gives Kyoto, Nara and Osaka separate real geometries, without merging nearby cities', async () => {
    localGeography();
    const places = ['Kyoto', 'Nara', 'Osaka'].map((name) => place(name));
    const data = await loadCityBoundaries(places, new AbortController().signal);
    const areas = buildVisitedCityAreas(places, data, new Set(['Nara']));
    expect(areas.features.map((f) => f.properties.placeId).sort()).toEqual([
      'Kyoto',
      'Nara',
      'Osaka',
    ]);
    expect(new Set(areas.features.map((f) => f.geometry))).toHaveLength(3);
    expect(
      areas.features.find((f) => f.properties.placeId === 'Nara')?.properties
        .recent,
    ).toBe(true);
    expect(new Set(areas.features.map((f) => f.properties.color)).size).toBe(3);
  });
  it('resolves every bundled catalog city, including Tokyo as its 23-ward urban area', async () => {
    localGeography();
    const places = japanCityCatalog.map((city) => place(city.name));
    const data = await loadCityBoundaries(places, new AbortController().signal);
    const areas = buildVisitedCityAreas(places, data, new Set());
    expect(areas.features.map((f) => f.properties.placeId).sort()).toEqual(
      places.map((p) => p.id).sort(),
    );
    const tokyo = data.find((f) => f.properties.name === 'Tokyo')!;
    expect(tokyo.geometry.type).toBe('MultiPolygon');
    expect(boundaryContains(tokyo, place('Tokyo'))).toBe(true);
    expect(boundaryContains(tokyo, place('Yokohama'))).toBe(false);
  });
  it('uses coordinates for custom Japanese names without inventing areas for other countries', async () => {
    localGeography();
    const custom = place('Kyoto', { name: '京都市' });
    const abroad = place('Kyoto', {
      id: 'abroad',
      countryCode: 'CA',
      latitude: 45.5,
      longitude: -73.5,
    });
    const data = await loadCityBoundaries(
      [custom, abroad],
      new AbortController().signal,
    );
    expect(
      buildVisitedCityAreas([custom, abroad], data, new Set()).features.map(
        (f) => f.properties.placeId,
      ),
    ).toEqual(['Kyoto']);
  });
  it('keeps water holes unfilled', () => {
    const boundary: CityBoundary = {
      type: 'Feature',
      properties: { name: 'Synthetic' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
            [0, 0],
          ],
          [
            [4, 4],
            [6, 4],
            [6, 6],
            [4, 6],
            [4, 4],
          ],
        ],
      },
    };
    expect(
      boundaryContains(boundary, place('Nara', { longitude: 5, latitude: 5 })),
    ).toBe(false);
    expect(
      boundaryContains(boundary, place('Nara', { longitude: 2, latitude: 2 })),
    ).toBe(true);
  });
  it('keeps the map usable when public boundary assets fail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(
      await loadCityBoundaries([place('Nara')], new AbortController().signal),
    ).toEqual([]);
  });
  it('adds translucent geographic fills below roads and labels with their data credit', () => {
    const boundaries = JSON.parse(
      readFileSync('public/maps/japan-areas/0.geojson', 'utf8'),
    ) as FeatureCollection;
    const style = localBasemapStyle();
    style.layers.push({ id: 'roads', type: 'line', source: 'countries' });
    const areas = buildVisitedCityAreas(
      [place('Kyoto')],
      boundaries.features as CityBoundary[],
      new Set(),
    );
    expect(areas.features).toHaveLength(1);
    addVisitedCityAreas(style, areas);
    expect(
      style.layers.findIndex((layer) => layer.id === VISITED_CITY_FILL),
    ).toBeLessThan(style.layers.findIndex((layer) => layer.id === 'roads'));
    expect(style.sources['visited-city-areas']).toMatchObject({
      type: 'geojson',
      data: areas,
      attribution: expect.stringContaining('geoBoundaries'),
    });
  });
});
