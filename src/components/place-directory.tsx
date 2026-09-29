'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { countryName } from '@/lib/content/visitor-format';
import type { VisitorPlaceSummary } from '@/lib/content/visitor-types';

export function PlaceDirectory({ places }: { places: VisitorPlaceSummary[] }) {
  const [query, setQuery] = useState('');
  const filteredPlaces = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('en');

    if (!normalizedQuery) return places;

    return places.filter((place) =>
      [place.name, place.region, countryName(place.countryCode)]
        .filter(Boolean)
        .some((value) =>
          value!.toLocaleLowerCase('en').includes(normalizedQuery),
        ),
    );
  }, [places, query]);

  return (
    <div className="place-directory">
      <label htmlFor="place-directory-search">Find a published place</label>
      <input
        autoComplete="off"
        id="place-directory-search"
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search a city, region, or country"
        type="search"
        value={query}
      />
      {filteredPlaces.length > 0 ? (
        <ul className="place-directory__grid">
          {filteredPlaces.map((place, index) => (
            <li key={place.id}>
              <Link href={`/places/${place.slug}`}>
                <span className="place-directory__index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p>
                    {[place.region, countryName(place.countryCode)]
                      .filter(Boolean)
                      .join(' / ')}
                  </p>
                  <h2>{place.name}</h2>
                  <small>
                    {place.storyCount}{' '}
                    {place.storyCount === 1 ? 'field record' : 'field records'}
                  </small>
                </div>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="directory-empty">
          No published location matches that search.
        </p>
      )}
    </div>
  );
}
