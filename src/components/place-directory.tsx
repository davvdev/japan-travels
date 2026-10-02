'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { countryName } from '@/lib/content/visitor-format';
import type { VisitorPlaceSummary } from '@/lib/content/visitor-types';
import { useVisitorLocale } from './visitor-locale';
import { translate } from '@/lib/i18n/messages';

export function PlaceDirectory({ places }: { places: VisitorPlaceSummary[] }) {
  const locale = useVisitorLocale();
  const [query, setQuery] = useState('');
  const filteredPlaces = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('en');

    if (!normalizedQuery) return places;

    return places.filter((place) =>
      [place.name, place.region, countryName(place.countryCode, locale)]
        .filter(Boolean)
        .some((value) =>
          value!.toLocaleLowerCase('en').includes(normalizedQuery),
        ),
    );
  }, [places, query, locale]);

  return (
    <div className="place-directory">
      <label htmlFor="place-directory-search">
        {translate(locale, 'findPlace')}
      </label>
      <input
        autoComplete="off"
        id="place-directory-search"
        onChange={(event) => setQuery(event.target.value)}
        placeholder={translate(locale, 'searchCountry')}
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
                    {[place.region, countryName(place.countryCode, locale)]
                      .filter(Boolean)
                      .join(' / ')}
                  </p>
                  <h2>{place.name}</h2>
                  <small>
                    {translate(
                      locale,
                      place.storyCount === 1 ? 'recordOne' : 'recordMany',
                      { count: place.storyCount },
                    )}
                  </small>
                </div>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="directory-empty">
          {translate(locale, 'noSearchResults')}
        </p>
      )}
    </div>
  );
}
