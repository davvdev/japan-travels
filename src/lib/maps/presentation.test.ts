import { describe, expect, it, vi } from 'vitest';
import type { Map, StyleSpecification } from 'maplibre-gl';
import {
  JAPAN_CAMERA,
  TOKYO_CAMERA,
  initialTravelCamera,
  MAP_PALETTE,
  styleTravelMap,
  addMapRelief,
  updateMapLocale,
} from './presentation';

function providerStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://example.test/fonts/{fontstack}/{range}.pbf',
    sources: {
      carto: {
        type: 'vector',
        url: 'https://example.test/tiles.json',
        attribution: 'Provider credit',
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': '#fff', 'background-opacity': 1 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'carto',
        'source-layer': 'water',
        paint: { 'fill-color': '#ddd' },
      },
      {
        id: 'road_mot_fill',
        type: 'line',
        source: 'carto',
        'source-layer': 'transportation',
        paint: { 'line-color': '#fff', 'line-width': 2 },
      },
      {
        id: 'place_city',
        type: 'symbol',
        source: 'carto',
        'source-layer': 'place',
        filter: ['==', 'class', 'city'],
        layout: { 'text-field': '{name_en}', 'text-size': 12 },
      },
      {
        id: 'housenumber',
        type: 'symbol',
        source: 'carto',
        'source-layer': 'housenumber',
        layout: { 'text-field': '{housenumber}' },
      },
    ],
  };
}

describe('travel map presentation', () => {
  it('translates existing text layers without replacing the style or changing house numbers', () => {
    const map = {
      getStyle: () => providerStyle(),
      setLayoutProperty: vi.fn(),
      setStyle: vi.fn(),
      jumpTo: vi.fn(),
    };
    updateMapLocale(map as unknown as Map, 'ja');
    expect(map.setLayoutProperty.mock.calls).toEqual([
      [
        'place_city',
        'text-field',
        [
          'coalesce',
          ['get', 'name_ja'],
          ['get', 'name:ja'],
          ['get', 'name_en'],
          ['get', 'name'],
        ],
      ],
    ]);
    expect(map.setStyle).not.toHaveBeenCalled();
    expect(map.jumpTo).not.toHaveBeenCalled();
  });
  it('starts with a tilted southwestern Japan camera before viewport framing', () => {
    expect(JAPAN_CAMERA).toEqual({
      center: [131.96, 32.58],
      zoom: 7,
      pitch: 60,
      bearing: 20,
    });
    expect(initialTravelCamera(false)).toEqual(JAPAN_CAMERA);
  });

  it('starts phone maps around Tokyo without changing the angle or zoom', () => {
    expect(initialTravelCamera(true)).toEqual(TOKYO_CAMERA);
    expect(TOKYO_CAMERA).toEqual({
      center: [139.7671, 35.6812],
      zoom: JAPAN_CAMERA.zoom,
      pitch: JAPAN_CAMERA.pitch,
      bearing: JAPAN_CAMERA.bearing,
    });
  });

  it('styles detailed geography without mutating the provider or losing credit/detail', () => {
    const original = providerStyle();
    const snapshot = structuredClone(original);
    const styled = styleTravelMap(original, 'en');
    expect(original).toEqual(snapshot);
    expect(styled.sources).toEqual(original.sources);
    expect(styled.glyphs).toBe(original.glyphs);
    expect(styled.layers[0]).toMatchObject({
      paint: { 'background-color': MAP_PALETTE.land, 'background-opacity': 1 },
    });
    expect(styled.layers[1]).toMatchObject({
      paint: { 'fill-color': MAP_PALETTE.water },
    });
    expect(styled.layers[2]).toMatchObject({
      paint: { 'line-color': MAP_PALETTE.highway, 'line-width': 2 },
    });
    expect(styled.layers[3]).toMatchObject({
      filter: ['==', 'class', 'city'],
      layout: {
        'text-size': 12,
        'text-pitch-alignment': 'viewport',
        'text-rotation-alignment': 'viewport',
      },
    });
    expect(styled.layers[4]).toMatchObject({
      layout: { 'text-field': '{housenumber}' },
      paint: { 'text-color': MAP_PALETTE.label },
    });
  });

  it.each([
    ['en', 'en'],
    ['fr-CA', 'fr'],
    ['ja', 'ja'],
  ] as const)(
    'uses localized labels for %s with fallback names',
    (locale, language) => {
      const styled = styleTravelMap(providerStyle(), locale);
      expect(styled.layers[3]).toMatchObject({
        layout: {
          'text-field': [
            'coalesce',
            ['get', `name_${language}`],
            ['get', `name:${language}`],
            ['get', 'name_en'],
            ['get', 'name'],
          ],
        },
      });
    },
  );

  it('keeps the offline outline fallback consistent with the detailed map palette', () => {
    const fallback: StyleSpecification = {
      version: 8,
      sources: { countries: { type: 'geojson', data: '/maps/world.geojson' } },
      layers: [
        { id: 'background', type: 'background' },
        { id: 'countries', type: 'fill', source: 'countries' },
      ],
    };
    expect(styleTravelMap(fallback, 'en').layers).toMatchObject([
      { paint: { 'background-color': MAP_PALETTE.water } },
      {
        paint: {
          'fill-color': MAP_PALETTE.land,
          'fill-outline-color': MAP_PALETTE.boundary,
        },
      },
    ]);
  });

  it('uses coordinated woodland, park and building colors', () => {
    const original: StyleSpecification = {
      ...providerStyle(),
      layers: [
        {
          id: 'landcover',
          type: 'fill',
          source: 'carto',
          'source-layer': 'landcover',
        },
        { id: 'park', type: 'fill', source: 'carto', 'source-layer': 'park' },
        {
          id: 'building',
          type: 'fill',
          source: 'carto',
          'source-layer': 'building',
        },
        {
          id: 'building-top',
          type: 'fill',
          source: 'carto',
          'source-layer': 'building',
        },
      ],
    };
    expect(styleTravelMap(original, 'en').layers).toMatchObject([
      { paint: { 'fill-color': MAP_PALETTE.park } },
      { paint: { 'fill-color': MAP_PALETTE.park } },
      { paint: { 'fill-color': MAP_PALETTE.building } },
      { paint: { 'fill-color': MAP_PALETTE.buildingTop } },
    ]);
  });

  it('styles the live CARTO schema and preserves actual house-number text', () => {
    const style: StyleSpecification = {
      ...providerStyle(),
      layers: [
        {
          id: 'landcover',
          type: 'fill',
          source: 'carto',
          'source-layer': 'landuse',
        },
        {
          id: 'park_nature_reserve',
          type: 'fill',
          source: 'carto',
          'source-layer': 'landuse',
        },
        {
          id: 'building',
          type: 'fill',
          source: 'carto',
          'source-layer': 'buildings',
        },
        {
          id: 'road_mot_fill',
          type: 'line',
          source: 'carto',
          'source-layer': 'roads',
        },
        {
          id: 'road_minor_fill',
          type: 'line',
          source: 'carto',
          'source-layer': 'roads',
        },
        {
          id: 'boundary_country',
          type: 'line',
          source: 'carto',
          'source-layer': 'boundaries',
        },
        {
          id: 'housenumber',
          type: 'symbol',
          source: 'carto',
          'source-layer': 'buildings',
          layout: { 'text-field': '{housenumber}' },
        },
      ],
    };
    const styled = styleTravelMap(style, 'ja');
    expect(styled.layers).toMatchObject([
      { paint: { 'fill-color': MAP_PALETTE.park } },
      { paint: { 'fill-color': MAP_PALETTE.park } },
      { paint: { 'fill-color': MAP_PALETTE.building } },
      { paint: { 'line-color': MAP_PALETTE.highway } },
      {
        paint: {
          'line-color': MAP_PALETTE.road,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            7,
            0.2,
            10,
            0.45,
            13,
            0.85,
            15,
            1,
          ],
        },
      },
      { paint: { 'line-color': MAP_PALETTE.boundary } },
      { layout: { 'text-field': '{housenumber}' } },
    ]);
    const map = { getStyle: () => styled, setLayoutProperty: vi.fn() };
    updateMapLocale(map as unknown as Map, 'fr-CA');
    expect(map.setLayoutProperty).not.toHaveBeenCalled();
  });

  it('adds terrain below roads while keeping the offline fallback independent', () => {
    const style = styleTravelMap(providerStyle(), 'en');
    addMapRelief(style);
    expect(
      style.layers.findIndex((layer) => layer.id === 'terrain-hillshade'),
    ).toBeLessThan(
      style.layers.findIndex((layer) => layer.id === 'road_mot_fill'),
    );
    expect(style.sources['terrain-relief']).toMatchObject({
      type: 'raster-dem',
      encoding: 'terrarium',
      attribution: expect.stringContaining('Mapzen'),
    });
    const fallback: StyleSpecification = {
      version: 8,
      sources: { countries: { type: 'geojson', data: '/maps/world.geojson' } },
      layers: [],
    };
    addMapRelief(fallback);
    expect(fallback.sources['terrain-relief']).toBeUndefined();
  });
});
