'use client';

import { type FormEvent, useEffect, useState } from 'react';

import {
  assignSectionLocationAction,
  clearSectionLocationAction,
} from '@/app/admin/posts/actions';
import type { LocationSearchResult } from '@/lib/geocoding/location-search';
import { CustomLocationForm } from './custom-location-form';

type SearchResponse = {
  results?: LocationSearchResult[];
  worldwideSearchEnabled?: boolean;
  message?: string | null;
  error?: string;
};

type SectionLocationPickerProps = {
  postId: string;
  sectionId: string;
  currentLocation: string | null;
};

export function SectionLocationPicker({
  postId,
  sectionId,
  currentLocation,
}: SectionLocationPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchRevision, setSearchRevision] = useState(0);
  const [customOpen, setCustomOpen] = useState(false);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) {
      setMessage('Type at least two characters.');
      setResults([]);
      return;
    }
    setSearchRevision((current) => current + 1);
  }

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) return;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setSearching(true);
      setMessage(null);
      try {
        const response = await fetch(
          `/api/admin/locations/search?q=${encodeURIComponent(normalized)}`,
          { cache: 'no-store', signal: controller.signal },
        );
        const payload = (await response.json()) as SearchResponse;
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(payload.error || 'Search failed.');
        setResults(payload.results ?? []);
        setMessage(
          payload.message ??
            (payload.results?.length
              ? null
              : 'No matching city was found. Try the city and country together.'),
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        setResults([]);
        setMessage(
          error instanceof Error
            ? error.message
            : 'The city search could not be completed.',
        );
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, searchRevision]);

  return (
    <section className="section-location-picker" aria-label="Section location">
      <div className="section-location-picker__current">
        <div>
          <span>Location</span>
          <strong>{currentLocation ?? 'No city selected yet'}</strong>
        </div>
        {currentLocation ? (
          <form action={clearSectionLocationAction}>
            <input type="hidden" name="postId" value={postId} />
            <input type="hidden" name="sectionId" value={sectionId} />
            <button className="text-button" type="submit">
              Remove
            </button>
          </form>
        ) : null}
      </div>

      <form className="location-search-form" onSubmit={submitSearch}>
        <label htmlFor={`location-search-${sectionId}`}>Search any city</label>
        <div>
          <input
            id={`location-search-${sectionId}`}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setResults([]);
              setMessage(null);
              setSearching(false);
            }}
            maxLength={100}
            placeholder="Nara or Montréal, Canada"
            autoComplete="off"
          />
          <button
            className="secondary-button"
            type="submit"
            disabled={searching}
          >
            {searching ? 'Searching…' : 'Search'}
          </button>
        </div>
      </form>

      {message ? (
        <p className="location-search-message" role="status">
          {message}
        </p>
      ) : null}

      {results.length > 0 ? (
        <div
          className="location-search-results"
          aria-label="City search results"
        >
          {results.map((result) => (
            <form
              action={assignSectionLocationAction}
              key={`${result.source}:${result.providerId}`}
            >
              <input type="hidden" name="postId" value={postId} />
              <input type="hidden" name="sectionId" value={sectionId} />
              <input
                type="hidden"
                name="providerId"
                value={result.providerId}
              />
              <input type="hidden" name="source" value={result.source} />
              <input type="hidden" name="name" value={result.name} />
              <input type="hidden" name="region" value={result.region} />
              <input
                type="hidden"
                name="countryCode"
                value={result.countryCode}
              />
              <input type="hidden" name="latitude" value={result.latitude} />
              <input type="hidden" name="longitude" value={result.longitude} />
              <button type="submit">
                <span>{result.name}</span>
                <small>{result.label}</small>
              </button>
            </form>
          ))}
        </div>
      ) : null}
      <button
        className="text-button"
        type="button"
        aria-expanded={customOpen}
        onClick={() => setCustomOpen((open) => !open)}
      >
        {customOpen ? 'Cancel custom place' : 'Add a custom place'}
      </button>
      {customOpen ? (
        <CustomLocationForm
          postId={postId}
          sectionId={sectionId}
          suggestedName={query.trim()}
        />
      ) : null}
    </section>
  );
}
