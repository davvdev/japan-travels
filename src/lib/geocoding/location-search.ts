import { japanCityCatalog } from './japan-city-catalog';

export type LocationSearchResult = {
  providerId: string;
  source: 'local_catalog' | 'mapbox' | 'manual';
  name: string;
  region: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  label: string;
};

type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function stringValue(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function searchLocalLocations(
  query: string,
  limit = 6,
): LocationSearchResult[] {
  const normalized = query.trim().toLocaleLowerCase('en');

  if (!normalized) return [];

  return japanCityCatalog
    .filter((city) =>
      `${city.name} ${city.region} Japan`
        .toLocaleLowerCase('en')
        .includes(normalized),
    )
    .slice(0, limit)
    .map((city) => ({
      providerId: `catalog:jp:${city.name.toLocaleLowerCase('en')}`,
      source: 'local_catalog' as const,
      name: city.name,
      region: city.region,
      countryCode: city.countryCode,
      latitude: city.latitude,
      longitude: city.longitude,
      label: `${city.name}, ${city.region}, Japan`,
    }));
}

export function parseMapboxLocations(payload: unknown): LocationSearchResult[] {
  const root = record(payload);
  const features = Array.isArray(root?.features) ? root.features : [];

  return features.flatMap((feature): LocationSearchResult[] => {
    const featureRecord = record(feature);
    const properties = record(featureRecord?.properties);
    const context = record(properties?.context);
    const coordinates = record(properties?.coordinates);
    const geometry = record(featureRecord?.geometry);
    const geometryCoordinates = Array.isArray(geometry?.coordinates)
      ? geometry.coordinates
      : [];
    const country = record(context?.country);
    const region = record(context?.region);
    const name = stringValue(properties?.name);
    const providerId =
      stringValue(properties?.mapbox_id) ?? stringValue(featureRecord?.id);
    const countryCode = (
      stringValue(country?.country_code) ??
      stringValue(country?.country_code_alpha_2)
    )?.toUpperCase();
    const longitude =
      numberValue(coordinates?.longitude) ??
      numberValue(geometryCoordinates[0]);
    const latitude =
      numberValue(coordinates?.latitude) ?? numberValue(geometryCoordinates[1]);

    if (
      !name ||
      !providerId ||
      !countryCode ||
      countryCode.length !== 2 ||
      latitude === null ||
      longitude === null ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return [];
    }

    const placeFormatted = stringValue(properties?.place_formatted);
    const regionName = stringValue(region?.name) ?? '';

    return [
      {
        providerId,
        source: 'mapbox',
        name,
        region: regionName,
        countryCode,
        latitude,
        longitude,
        label: placeFormatted
          ? `${name}, ${placeFormatted}`
          : [name, regionName, countryCode].filter(Boolean).join(', '),
      },
    ];
  });
}
