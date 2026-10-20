import type { FeatureCollection, LineString } from 'geojson';
import type { StyleSpecification, ExpressionSpecification } from 'maplibre-gl';
import type { HomeMapPlace, HomeMapTrip } from '@/lib/content/visitor-types';

export const TRIP_ROUTE_SOURCE = 'story-trip-routes';
export const TRIP_ROUTE_LINE = 'story-trip-line';

export function buildTripRoutes(
  trips: HomeMapTrip[],
  places: HomeMapPlace[],
): FeatureCollection<LineString, { tripId: string }> {
  const byId = new Map(places.map((place) => [place.id, place]));
  return {
    type: 'FeatureCollection',
    features: trips.flatMap((trip) => {
      const coordinates: [number, number][] = [];
      // Preserve returns to earlier stops, while collapsing adjacent repeats.
      for (const id of trip.stops) {
        const place = byId.get(id);
        if (!place) continue;
        const point: [number, number] = [place.longitude, place.latitude];
        const last = coordinates.at(-1);
        if (!last || last[0] !== point[0] || last[1] !== point[1])
          coordinates.push(point);
      }
      if (new Set(coordinates.map((point) => point.join(','))).size < 2)
        return [];
      return [
        {
          type: 'Feature' as const,
          id: trip.id,
          properties: { tripId: trip.id },
          geometry: { type: 'LineString' as const, coordinates },
        },
      ];
    }),
  };
}

export function tripRoutePaint(selectedId: string) {
  const selected: ExpressionSpecification = [
    '==',
    ['get', 'tripId'],
    selectedId,
  ];
  return {
    'line-color': [
      'case',
      selected,
      '#f2f0e7',
      '#bbc5b8',
    ] as ExpressionSpecification,
    'line-width': ['case', selected, 3, 1.3] as ExpressionSpecification,
    'line-opacity': [
      'case',
      selected,
      0.95,
      selectedId ? 0.1 : 0.4,
    ] as ExpressionSpecification,
  };
}

export function addTripRoutes(
  style: StyleSpecification,
  trips: HomeMapTrip[],
  places: HomeMapPlace[],
) {
  const data = buildTripRoutes(trips, places);
  if (!data.features.length) return;
  style.sources[TRIP_ROUTE_SOURCE] = { type: 'geojson', data };
  let before = style.layers.findIndex((layer) => layer.type === 'symbol');
  if (before < 0) before = style.layers.length;
  style.layers.splice(before, 0, {
    id: TRIP_ROUTE_LINE,
    type: 'line',
    source: TRIP_ROUTE_SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: tripRoutePaint(''),
  });
}
