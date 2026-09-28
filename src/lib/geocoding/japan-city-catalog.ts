export type CatalogCity = {
  name: string;
  region: string;
  countryCode: 'JP';
  latitude: number;
  longitude: number;
};

export type CitySuggestion = CatalogCity & {
  distanceKm: number;
  source: 'local_catalog';
};

export const japanCityCatalog: readonly CatalogCity[] = [
  {
    name: 'Tokyo',
    region: 'Tokyo',
    countryCode: 'JP',
    latitude: 35.6762,
    longitude: 139.6503,
  },
  {
    name: 'Yokohama',
    region: 'Kanagawa',
    countryCode: 'JP',
    latitude: 35.4437,
    longitude: 139.638,
  },
  {
    name: 'Kyoto',
    region: 'Kyoto',
    countryCode: 'JP',
    latitude: 35.0116,
    longitude: 135.7681,
  },
  {
    name: 'Osaka',
    region: 'Osaka',
    countryCode: 'JP',
    latitude: 34.6937,
    longitude: 135.5023,
  },
  {
    name: 'Nara',
    region: 'Nara',
    countryCode: 'JP',
    latitude: 34.6851,
    longitude: 135.8048,
  },
  {
    name: 'Kobe',
    region: 'Hyogo',
    countryCode: 'JP',
    latitude: 34.6901,
    longitude: 135.1955,
  },
  {
    name: 'Hiroshima',
    region: 'Hiroshima',
    countryCode: 'JP',
    latitude: 34.3853,
    longitude: 132.4553,
  },
  {
    name: 'Fukuoka',
    region: 'Fukuoka',
    countryCode: 'JP',
    latitude: 33.5904,
    longitude: 130.4017,
  },
  {
    name: 'Sapporo',
    region: 'Hokkaido',
    countryCode: 'JP',
    latitude: 43.0618,
    longitude: 141.3545,
  },
  {
    name: 'Sendai',
    region: 'Miyagi',
    countryCode: 'JP',
    latitude: 38.2682,
    longitude: 140.8694,
  },
  {
    name: 'Kanazawa',
    region: 'Ishikawa',
    countryCode: 'JP',
    latitude: 36.5613,
    longitude: 136.6562,
  },
  {
    name: 'Nagoya',
    region: 'Aichi',
    countryCode: 'JP',
    latitude: 35.1815,
    longitude: 136.9066,
  },
  {
    name: 'Takayama',
    region: 'Gifu',
    countryCode: 'JP',
    latitude: 36.1461,
    longitude: 137.2522,
  },
  {
    name: 'Nagasaki',
    region: 'Nagasaki',
    countryCode: 'JP',
    latitude: 32.7503,
    longitude: 129.8777,
  },
  {
    name: 'Hakone',
    region: 'Kanagawa',
    countryCode: 'JP',
    latitude: 35.2324,
    longitude: 139.107,
  },
  {
    name: 'Kamakura',
    region: 'Kanagawa',
    countryCode: 'JP',
    latitude: 35.3192,
    longitude: 139.5467,
  },
  {
    name: 'Nikko',
    region: 'Tochigi',
    countryCode: 'JP',
    latitude: 36.7199,
    longitude: 139.6982,
  },
  {
    name: 'Beppu',
    region: 'Oita',
    countryCode: 'JP',
    latitude: 33.2846,
    longitude: 131.4912,
  },
  {
    name: 'Naha',
    region: 'Okinawa',
    countryCode: 'JP',
    latitude: 26.2124,
    longitude: 127.6809,
  },
  {
    name: 'Matsumoto',
    region: 'Nagano',
    countryCode: 'JP',
    latitude: 36.238,
    longitude: 137.972,
  },
  {
    name: 'Kagoshima',
    region: 'Kagoshima',
    countryCode: 'JP',
    latitude: 31.5966,
    longitude: 130.5571,
  },
] as const;

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

export function distanceInKilometers(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
) {
  const earthRadiusKm = 6371;
  const latitudeDelta = degreesToRadians(latitudeB - latitudeA);
  const longitudeDelta = degreesToRadians(longitudeB - longitudeA);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(degreesToRadians(latitudeA)) *
      Math.cos(degreesToRadians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function suggestNearestJapaneseCity(
  latitude: number,
  longitude: number,
  maximumDistanceKm = 80,
): CitySuggestion | null {
  const nearest = japanCityCatalog
    .map((city) => ({
      ...city,
      distanceKm: distanceInKilometers(
        latitude,
        longitude,
        city.latitude,
        city.longitude,
      ),
      source: 'local_catalog' as const,
    }))
    .sort((left, right) => left.distanceKm - right.distanceKm)[0];

  return nearest && nearest.distanceKm <= maximumDistanceKm ? nearest : null;
}

export function searchJapaneseCities(query: string) {
  const normalized = query.trim().toLowerCase();

  if (!normalized) {
    return japanCityCatalog;
  }

  return japanCityCatalog.filter((city) =>
    `${city.name} ${city.region}`.toLowerCase().includes(normalized),
  );
}
