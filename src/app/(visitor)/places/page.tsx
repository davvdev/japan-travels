import type { Metadata } from 'next';

import { PlaceDirectory } from '@/components/place-directory';
import { listPublishedPlaces } from '@/lib/content/visitor-dal';

export const metadata: Metadata = {
  title: 'Places | Davidoko',
};

export default async function PlacesPage() {
  const places = await listPublishedPlaces();

  return (
    <div className="archive-page places-page">
      <header className="page-intro">
        <span
          className="display-kanji page-intro__kanji"
          lang="ja"
          aria-hidden="true"
        >
          場所
        </span>
        <div>
          <p className="eyebrow">Places / Published locations</p>
          <h1>Find a place in the archive.</h1>
        </div>
        <p>
          The same destinations shown on the map, available as a searchable list
          for touch, keyboard, and direct navigation.
        </p>
      </header>

      {places.length > 0 ? (
        <PlaceDirectory places={places} />
      ) : (
        <div className="directory-empty">
          <p className="eyebrow">Map standing by</p>
          <p>A city appears here after a location-linked story is published.</p>
        </div>
      )}
    </div>
  );
}
