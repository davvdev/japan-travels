import 'server-only';

import {
  parseMapboxLocations,
  searchLocalLocations,
  type LocationSearchResult,
} from './location-search';

export type LocationSearchResponse = {
  results: LocationSearchResult[];
  worldwideSearchEnabled: boolean;
  message: string | null;
};

function mergeResults(
  primary: LocationSearchResult[],
  fallback: LocationSearchResult[],
) {
  const seen = new Set<string>();

  return [...primary, ...fallback].filter((result) => {
    const identity = [result.countryCode, result.region, result.name]
      .join('|')
      .toLocaleLowerCase('en');

    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

export async function searchLocations(
  query: string,
): Promise<LocationSearchResponse> {
  const token =
    process.env.MAPBOX_SECRET_TOKEN ?? process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const localResults = searchLocalLocations(query);

  if (!token) {
    return {
      results: localResults,
      worldwideSearchEnabled: false,
      message:
        localResults.length > 0
          ? null
          : 'Worldwide city search is not configured yet. Add a Mapbox token, or use a Japanese city from the local catalog.',
    };
  }

  const parameters = new URLSearchParams({
    q: query,
    types: 'place',
    limit: '6',
    language: 'en',
    permanent: 'true',
    access_token: token,
  });

  try {
    const response = await fetch(
      `https://api.mapbox.com/search/geocode/v6/forward?${parameters.toString()}`,
      { cache: 'no-store' },
    );

    if (!response.ok) {
      throw new Error(`Mapbox returned ${response.status}.`);
    }

    const mapboxResults = parseMapboxLocations(await response.json());

    return {
      results: mergeResults(mapboxResults, localResults).slice(0, 6),
      worldwideSearchEnabled: true,
      message: null,
    };
  } catch {
    return {
      results: localResults,
      worldwideSearchEnabled: true,
      message:
        localResults.length > 0
          ? 'Worldwide search is temporarily unavailable; showing local matches.'
          : 'Worldwide city search is temporarily unavailable. Try again shortly.',
    };
  }
}
