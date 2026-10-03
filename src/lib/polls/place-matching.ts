type NamedPlace = {
  id: string;
  name: string;
  region: string | null;
  countryCode: string;
};

function normalized(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLocaleLowerCase('en');
}

export function matchingPollPlace(
  label: string,
  places: NamedPlace[],
  selectedId: string | null = null,
) {
  const matches = places.filter(
    (place) => normalized(place.name) === normalized(label),
  );
  if (selectedId)
    return matches.find((place) => place.id === selectedId)?.id ?? null;
  // Ambiguous city names should not silently link to the wrong country.
  return matches.length === 1 ? matches[0].id : null;
}

export function pollPlaceSuggestions<T extends NamedPlace>(places: T[]) {
  const counts = new Map<string, number>();
  for (const place of places) {
    const name = normalized(place.name);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return places.map((place) => ({
    place,
    // Native datalists return the value, not the label. Distinguish namesakes
    // in that value so choosing one retains its specific existing location.
    value:
      counts.get(normalized(place.name)) === 1
        ? place.name
        : `${place.name} (${[place.region, place.countryCode].filter(Boolean).join(', ')})`,
  }));
}
