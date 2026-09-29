'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';

import type { VisitorPlaceSummary } from '@/lib/content/visitor-types';

export function PlacesMenu({ places }: { places: VisitorPlaceSummary[] }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState('');
  const filteredPlaces = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('en');

    if (!normalizedQuery) return places;

    return places.filter((place) =>
      [place.name, place.region, place.countryCode]
        .filter(Boolean)
        .some((value) =>
          value!.toLocaleLowerCase('en').includes(normalizedQuery),
        ),
    );
  }, [places, query]);

  function closeMenu() {
    detailsRef.current?.removeAttribute('open');
  }

  return (
    <details className="places-menu" ref={detailsRef}>
      <summary>Places</summary>
      <div className="places-menu__panel">
        <div className="places-menu__heading">
          <span>Published locations</span>
          <Link href="/places" onClick={closeMenu}>
            View all
          </Link>
        </div>
        <label className="sr-only" htmlFor="places-menu-search">
          Search published places
        </label>
        <input
          autoComplete="off"
          id="places-menu-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a city or region"
          type="search"
          value={query}
        />
        {filteredPlaces.length > 0 ? (
          <ul>
            {filteredPlaces.map((place) => (
              <li key={place.id}>
                <Link href={`/places/${place.slug}`} onClick={closeMenu}>
                  <span>{place.name}</span>
                  <small>
                    {[place.region, place.countryCode]
                      .filter(Boolean)
                      .join(' / ')}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="places-menu__empty">No matching published place.</p>
        )}
      </div>
    </details>
  );
}
