'use client';
import { PlaceDirectory } from './place-directory';
import { useVisitorLocale } from './visitor-locale';
import { translate } from '@/lib/i18n/messages';
import type { VisitorPlaceSummary } from '@/lib/content/visitor-types';

export function PlacesContent({ places }: { places: VisitorPlaceSummary[] }) {
  const locale = useVisitorLocale();
  return (
    <div className="archive-page places-page">
      <header className="page-intro">
        <div>
          <p className="eyebrow">{translate(locale, 'placesEyebrow')}</p>
          <h1>{translate(locale, 'placesTitle')}</h1>
        </div>
      </header>

      {places.length > 0 ? (
        <PlaceDirectory places={places} />
      ) : (
        <div className="directory-empty">
          <p className="eyebrow">{translate(locale, 'emptyPlaces')}</p>
          <p>{translate(locale, 'emptyPlacesBody')}</p>
        </div>
      )}
    </div>
  );
}
