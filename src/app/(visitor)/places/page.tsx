import type { Metadata } from 'next';

import { PlaceDirectory } from '@/components/place-directory';
import { listPublishedPlaces } from '@/lib/content/visitor-dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

export const metadata: Metadata = {
  title: 'Places | Life in Japan',
};

export default async function PlacesPage() {
  const places = await listPublishedPlaces();
  const locale = await getVisitorLocale();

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
