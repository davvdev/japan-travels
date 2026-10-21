import type {
  CameraOptions,
  ExpressionSpecification,
  Map,
  StyleSpecification,
} from 'maplibre-gl';
import type { VisitorLocale } from '@/lib/i18n/messages';

// Keep the oblique view along western Japan. Desktop framing then brings
// Gotō and Yakushima just inside the left and bottom edges of each viewport.
export const JAPAN_CAMERA = {
  center: [131.96, 32.58] as [number, number],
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

export function frameSouthwestJapan(map: Map): CameraOptions {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const goto: [number, number] = [128.6, 32.7];
  const yakushima: [number, number] = [130.5, 30.23];
  const left = Math.min(64, width * 0.08);

  // Set the southern edge first, then pan horizontally in the tilted map.
  // Keeping Gotō's screen y preserves Yakushima's bottom clearance.
  const southern = map.project(yakushima);
  map.jumpTo(
    map.calculateAnchoredCameraOptions({
      anchorLocation: yakushima,
      anchorScreenPoint: [southern.x, height - 56],
    }),
  );
  const western = map.project(goto);
  map.jumpTo(
    map.calculateAnchoredCameraOptions({
      anchorLocation: goto,
      anchorScreenPoint: [left, western.y],
    }),
  );
  return { ...JAPAN_CAMERA, center: map.getCenter().toArray() };
}

export const MAP_PALETTE = {
  land: '#708778',
  water: '#365d6a',
  park: '#486e5c',
  residential: '#859182',
  building: '#a0ab95',
  buildingTop: '#bcc4ac',
  boundary: '#aebbad',
  road: '#cecbb3',
  highway: '#dfc18d',
  roadEdge: '#496662',
  rail: '#dfdbc1',
  label: '#fff2cf',
  secondaryLabel: '#e5e1c8',
  waterLabel: '#a9d9e2',
};

function localizedMapTextField(locale: VisitorLocale): ExpressionSpecification {
  const language = locale === 'fr-CA' ? 'fr' : locale;
  return [
    'coalesce',
    ['get', `name_${language}`],
    ['get', `name:${language}`],
    ['get', 'name_en'],
    ['get', 'name'],
  ];
}

// Update label expressions in place; leave sources, camera and feature states
// intact so a language change does not restart tiles or lose a selected trip.
export function updateMapLocale(map: Map, locale: VisitorLocale) {
  for (const layer of map.getStyle().layers) {
    if (
      layer.type === 'symbol' &&
      layer.layout?.['text-field'] &&
      layer['source-layer'] !== 'housenumber' &&
      layer.id !== 'housenumber'
    ) {
      map.setLayoutProperty(
        layer.id,
        'text-field',
        localizedMapTextField(locale),
      );
    }
  }
}

// Preserve the provider's sources, attribution, glyphs, filters and zoom-dependent
// detail. Only change presentation; basemap coordinates contain no private data.
export function styleTravelMap(
  original: StyleSpecification,
  locale: VisitorLocale,
): StyleSpecification {
  const style = structuredClone(original);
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
            : sourceLayer === 'landcover' ||
                sourceLayer === 'park' ||
                layer.id === 'landcover' ||
                layer.id.startsWith('park_')
              ? MAP_PALETTE.park
              : sourceLayer === 'landuse'
                ? MAP_PALETTE.residential
                : sourceLayer === 'building' || sourceLayer === 'buildings'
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
        sourceLayer === 'waterway' || sourceLayer === 'water'
          ? MAP_PALETTE.water
          : sourceLayer === 'boundary' || sourceLayer === 'boundaries'
            ? MAP_PALETTE.boundary
            : sourceLayer === 'transportation' || sourceLayer === 'roads'
              ? layer.id.includes('rail')
                ? layer.id.includes('dash')
                  ? MAP_PALETTE.roadEdge
                  : MAP_PALETTE.rail
                : layer.id.includes('case')
                  ? MAP_PALETTE.roadEdge
                  : layer.id.includes('mot') || layer.id.includes('trunk')
                    ? MAP_PALETTE.highway
                    : MAP_PALETTE.road
              : undefined;
      if (color) layer.paint = { ...layer.paint, 'line-color': color };
      if (
        (sourceLayer === 'transportation' || sourceLayer === 'roads') &&
        /minor|service|path/.test(layer.id)
      ) {
        layer.paint = {
          ...layer.paint,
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
        };
      }
      if (layer.id === 'rail') layer.minzoom = 12;
    }
    if (
      layer.type === 'symbol' &&
      layer.layout?.['text-field'] &&
      sourceLayer !== 'housenumber' &&
      layer.id !== 'housenumber'
    ) {
      const isWater =
        sourceLayer === 'water_name' ||
        sourceLayer === 'waterway' ||
        sourceLayer === 'water' ||
        layer.id.startsWith('watername_');
      layer.paint = {
        ...layer.paint,
        'text-color': isWater
          ? MAP_PALETTE.waterLabel
          : sourceLayer === 'place' || sourceLayer === 'places'
            ? MAP_PALETTE.secondaryLabel
            : MAP_PALETTE.label,
        'text-halo-color': isWater ? MAP_PALETTE.water : MAP_PALETTE.land,
        'text-halo-width': 1.2,
      };
      layer.layout = {
        ...layer.layout,
        'text-field': localizedMapTextField(locale),
        // Keep names readable while the geography tilts underneath them.
        'text-pitch-alignment': 'viewport',
        'text-rotation-alignment':
          layer.layout['symbol-placement'] === 'line' ? 'auto' : 'viewport',
      };
      if ((sourceLayer === 'poi' || sourceLayer === 'pois') && !isWater) {
        layer.minzoom = Math.max(14, (layer.minzoom ?? 15) - 1);
        layer.layout['text-transform'] = 'none';
      }
    }
    if (
      layer.type === 'symbol' &&
      (sourceLayer === 'housenumber' || layer.id === 'housenumber')
    ) {
      layer.paint = {
        ...layer.paint,
        'text-color': MAP_PALETTE.label,
        'text-halo-color': MAP_PALETTE.land,
      };
    }
  }
  return style;
}

export function addMapRelief(style: StyleSpecification) {
  // The local fallback must remain independent of external tile services.
  if (style.sources.countries) return;
  style.sources['terrain-relief'] = {
    type: 'raster-dem',
    tiles: [
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
    ],
    tileSize: 256,
    // Soft relief can reuse these tiles at street zooms; roads/buildings keep
    // their full vector detail without fetching finer elevation rasters.
    maxzoom: 10,
    encoding: 'terrarium',
    attribution:
      '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Terrain: Mapzen · USGS · NOAA</a>',
  };
  let before = style.layers.findIndex(
    (layer) => layer.type === 'line' || layer.type === 'symbol',
  );
  if (before < 0) before = style.layers.length;
  style.layers.splice(before, 0, {
    id: 'terrain-hillshade',
    type: 'hillshade',
    source: 'terrain-relief',
    minzoom: 5,
    paint: {
      'hillshade-illumination-anchor': 'map',
      'hillshade-illumination-direction': 315,
      'hillshade-exaggeration': 0.28,
      'hillshade-shadow-color': 'rgba(27, 35, 39, 0.45)',
      'hillshade-highlight-color': 'rgba(239, 236, 227, 0.22)',
      'hillshade-accent-color': 'rgba(55, 67, 61, 0.25)',
    },
  });
}
