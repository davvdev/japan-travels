import type {
  Feature,
  FeatureCollection,
  MultiPolygon,
  Polygon,
  Position,
} from 'geojson';
import type { StyleSpecification } from 'maplibre-gl';
import type { HomeMapPlace } from '@/lib/content/visitor-types';

export type CityBoundary = Feature<Polygon | MultiPolygon, { name: string }>;
export type CityBoundaryIndex = {
  id: number;
  name: string;
  bounds: [number, number, number, number];
  chunk: number;
};
export type VisitedCityAreas = FeatureCollection<
  Polygon | MultiPolygon,
  {
    placeId: string;
    color: string;
    recent: boolean;
  }
>;
export const VISITED_CITY_FILL = 'visited-city-fill';
export const CITY_AREA_SOURCE = 'visited-city-areas';
const COLORS = [
  '#bed2ad',
  '#aacdd3',
  '#dfc99d',
  '#9dbbdb',
  '#c6b1d3',
  '#d5b1a0',
];
const normalize = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

export function boundaryCandidates(
  place: HomeMapPlace,
  index: CityBoundaryIndex[],
) {
  if (place.countryCode !== 'JP') return [];
  const nearby = index.filter(
    ({ bounds: [w, s, e, n] }) =>
      place.longitude >= w - 0.02 &&
      place.longitude <= e + 0.02 &&
      place.latitude >= s - 0.02 &&
      place.latitude <= n + 0.02,
  );
  const named = nearby.filter(
    (entry) => normalize(entry.name) === normalize(place.name),
  );
  if (named.length) return named;
  // The Tokyo composite is only used for a place explicitly named Tokyo.
  return nearby.filter((entry) => entry.name !== 'Tokyo');
}

function inRing([x, y]: Position, ring: Position[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}
export function boundaryContains(boundary: CityBoundary, place: HomeMapPlace) {
  const point = [place.longitude, place.latitude];
  const polygons =
    boundary.geometry.type === 'Polygon'
      ? [boundary.geometry.coordinates]
      : boundary.geometry.coordinates;
  return polygons.some(
    (polygon) =>
      inRing(point, polygon[0]) &&
      !polygon.slice(1).some((hole) => inRing(point, hole)),
  );
}

export function buildVisitedCityAreas(
  places: HomeMapPlace[],
  boundaries: CityBoundary[],
  recentIds: ReadonlySet<string>,
): VisitedCityAreas {
  const features: VisitedCityAreas['features'] = [];
  const sorted = [...places].sort((a, b) => a.id.localeCompare(b.id));
  for (const [position, place] of sorted.entries()) {
    if (place.countryCode !== 'JP') continue;
    const contained = boundaries.filter((boundary) =>
      boundaryContains(boundary, place),
    );
    const named = contained.find(
      (boundary) =>
        normalize(boundary.properties.name) === normalize(place.name),
    );
    const boundary =
      named ??
      contained.find((boundary) => boundary.properties.name !== 'Tokyo');
    if (!boundary) continue;
    features.push({
      type: 'Feature',
      id: place.id,
      geometry: boundary.geometry,
      properties: {
        placeId: place.id,
        color: COLORS[position % COLORS.length],
        recent: recentIds.has(place.id),
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

export async function loadCityBoundaries(
  places: HomeMapPlace[],
  signal: AbortSignal,
): Promise<CityBoundary[]> {
  if (!places.some((place) => place.countryCode === 'JP')) return [];
  try {
    const response = await fetch('/maps/japan-areas/index.json', {
      signal,
      credentials: 'omit',
    });
    if (!response.ok) return [];
    const index: CityBoundaryIndex[] = await response.json();
    const candidates = places.flatMap((place) =>
      boundaryCandidates(place, index),
    );
    const ids = new Set(candidates.map((entry) => entry.id));
    const chunks = [...new Set(candidates.map((entry) => entry.chunk))];
    const collections = await Promise.all(
      chunks.map(async (chunk) => {
        try {
          const response = await fetch(`/maps/japan-areas/${chunk}.geojson`, {
            signal,
            credentials: 'omit',
          });
          if (!response.ok) return [];
          const data: FeatureCollection<
            Polygon | MultiPolygon,
            { name: string }
          > = await response.json();
          return data.features.filter((feature) => ids.has(Number(feature.id)));
        } catch {
          return [];
        }
      }),
    );
    return collections.flat();
  } catch {
    // Keep every destination accessible by its own label if geography fails.
    return [];
  }
}

export function addVisitedCityAreas(
  style: StyleSpecification,
  areas: VisitedCityAreas,
) {
  if (!areas.features.length) return;
  style.sources[CITY_AREA_SOURCE] = {
    type: 'geojson',
    data: areas,
    attribution:
      '<a href="https://www.geoboundaries.org/" target="_blank" rel="noopener">geoBoundaries</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
  };
  // Preserve roads and city names above the translucent geographic fill.
  let before = style.layers.findIndex(
    (layer) => layer.type === 'line' || layer.type === 'symbol',
  );
  if (before < 0) before = style.layers.length;
  style.layers.splice(
    before,
    0,
    {
      id: VISITED_CITY_FILL,
      type: 'fill',
      source: CITY_AREA_SOURCE,
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': [
          'case',
          ['boolean', ['feature-state', 'active'], false],
          0.75,
          ['boolean', ['feature-state', 'related'], false],
          0.64,
          ['boolean', ['feature-state', 'muted'], false],
          0.3,
          ['boolean', ['feature-state', 'hover'], false],
          0.62,
          ['boolean', ['feature-state', 'recent'], ['get', 'recent']],
          0.58,
          0.5,
        ],
      },
    },
    {
      id: 'visited-city-outline',
      type: 'line',
      source: CITY_AREA_SOURCE,
      paint: {
        'line-color': [
          'case',
          ['boolean', ['feature-state', 'active'], false],
          '#f2f0e7',
          ['get', 'color'],
        ],
        'line-width': [
          'case',
          ['boolean', ['feature-state', 'active'], false],
          3,
          ['boolean', ['feature-state', 'related'], false],
          2,
          1.4,
        ],
        'line-opacity': [
          'case',
          ['boolean', ['feature-state', 'muted'], false],
          0.6,
          ['boolean', ['feature-state', 'active'], false],
          1,
          ['boolean', ['feature-state', 'related'], false],
          1,
          0.95,
        ],
      },
    },
  );
}
