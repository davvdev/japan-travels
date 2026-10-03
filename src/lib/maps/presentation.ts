import type { CameraOptions, StyleSpecification } from 'maplibre-gl';
import type { VisitorLocale } from '@/lib/i18n/messages';

// The reference opens over Shikoku/Kyushu looking along western Japan, rather
// than framing the entire country from directly above. Preserve this desktop
// view; the narrower phone viewport starts around Tokyo instead.
export const JAPAN_CAMERA = {
  center: [132.911533, 33.074278] as [number, number],
  zoom: 7,
  bearing: 20,
  pitch: 60,
} satisfies CameraOptions;

export const TOKYO_CAMERA = {
  ...JAPAN_CAMERA,
  center: [139.7671, 35.6812] as [number, number],
} satisfies CameraOptions;

export function initialTravelCamera(isPhone: boolean): CameraOptions {
  return isPhone ? TOKYO_CAMERA : JAPAN_CAMERA;
}

export const MAP_PALETTE = {
  land: '#555961',
  water: '#343f50',
  park: '#50555c',
  residential: '#5e6169',
  building: '#696c73',
  buildingTop: '#787b82',
  boundary: '#91959d',
  road: '#888b92',
  highway: '#b1a695',
  roadEdge: '#484c54',
  label: '#f1ece2',
  waterLabel: '#d2dce8',
};

// Preserve the provider's sources, attribution, glyphs, filters and zoom-dependent
// detail. Only change presentation; basemap coordinates contain no private data.
export function styleTravelMap(
  original: StyleSpecification,
  locale: VisitorLocale,
): StyleSpecification {
  const style = structuredClone(original);
  const language = locale === 'fr-CA' ? 'fr' : locale;
  for (const layer of style.layers) {
    const sourceLayer = 'source-layer' in layer ? layer['source-layer'] : '';
    if (layer.type === 'background') {
      layer.paint = {
        ...layer.paint,
        'background-color': style.sources.countries
          ? MAP_PALETTE.water
          : MAP_PALETTE.land,
      };
    }
    if (layer.type === 'fill') {
      const color =
        layer.id === 'countries'
          ? MAP_PALETTE.land
          : layer.id === 'water' || sourceLayer === 'water'
            ? MAP_PALETTE.water
            : sourceLayer === 'landcover' || sourceLayer === 'park'
              ? MAP_PALETTE.park
              : sourceLayer === 'landuse'
                ? MAP_PALETTE.residential
                : sourceLayer === 'building'
                  ? layer.id === 'building-top'
                    ? MAP_PALETTE.buildingTop
                    : MAP_PALETTE.building
                  : undefined;
      if (color) layer.paint = { ...layer.paint, 'fill-color': color };
      if (layer.id === 'countries') {
        layer.paint = {
          ...layer.paint,
          'fill-outline-color': MAP_PALETTE.boundary,
        };
      }
    }
    if (layer.type === 'line') {
      const color =
        sourceLayer === 'waterway'
          ? MAP_PALETTE.water
          : sourceLayer === 'boundary'
            ? MAP_PALETTE.boundary
            : sourceLayer === 'transportation'
              ? layer.id.includes('case') || layer.id.includes('rail')
                ? MAP_PALETTE.roadEdge
                : layer.id.includes('mot') || layer.id.includes('trunk')
                  ? MAP_PALETTE.highway
                  : MAP_PALETTE.road
              : undefined;
      if (color) layer.paint = { ...layer.paint, 'line-color': color };
    }
    if (
      layer.type === 'symbol' &&
      layer.layout?.['text-field'] &&
      sourceLayer !== 'housenumber'
    ) {
      const isWater =
        sourceLayer === 'water_name' || sourceLayer === 'waterway';
      layer.paint = {
        ...layer.paint,
        'text-color': isWater ? MAP_PALETTE.waterLabel : MAP_PALETTE.label,
        'text-halo-color': isWater ? MAP_PALETTE.water : MAP_PALETTE.land,
        'text-halo-width': 1.2,
      };
      layer.layout = {
        ...layer.layout,
        'text-field': [
          'coalesce',
          ['get', `name_${language}`],
          ['get', `name:${language}`],
          ['get', 'name_en'],
          ['get', 'name'],
        ],
        // Keep names readable while the geography tilts underneath them.
        'text-pitch-alignment': 'viewport',
        'text-rotation-alignment':
          layer.layout['symbol-placement'] === 'line' ? 'auto' : 'viewport',
      };
    }
    if (layer.type === 'symbol' && sourceLayer === 'housenumber') {
      layer.paint = {
        ...layer.paint,
        'text-color': MAP_PALETTE.label,
        'text-halo-color': MAP_PALETTE.land,
      };
    }
  }
  return style;
}
