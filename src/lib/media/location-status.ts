export type LocationSuggestionSource =
  'none' | 'local_catalog' | 'mapbox' | 'manual';

export function describeProcessedLocation({
  hasGps,
  suggestedCity,
  suggestedRegion,
}: {
  hasGps: boolean;
  suggestedCity: string | null;
  suggestedRegion: string | null;
}) {
  const matchedLocation = [suggestedCity, suggestedRegion]
    .filter(Boolean)
    .join(', ');

  if (matchedLocation) {
    return matchedLocation;
  }

  return hasGps
    ? 'GPS found · choose a city manually'
    : 'No GPS found · choose a city manually';
}

export function describeLocationReview({
  hasGps,
  source,
}: {
  hasGps: boolean;
  source: LocationSuggestionSource;
}) {
  if (source === 'local_catalog') {
    return 'Suggested from the current local Japan catalog';
  }

  if (source === 'mapbox') {
    return 'Suggested by the configured map search provider';
  }

  if (source === 'manual') {
    return 'Manually confirmed';
  }

  return hasGps
    ? 'GPS metadata found; no city matched the current local catalog'
    : 'No GPS metadata found; choose the city manually';
}
