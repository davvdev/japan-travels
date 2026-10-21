'use client';

import { useVisitorLocale } from './visitor-locale';
import Link from 'next/link';

import {
  formatPublishedDate,
  formatTripDates,
} from '@/lib/content/visitor-format';
import type { VisitorStorySummary } from '@/lib/content/visitor-types';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function StoryRecordCard({
  index,
  story,
  locale: initialLocale = 'en',
}: {
  index: number;
  story: VisitorStorySummary;
  locale?: VisitorLocale;
}) {
  const locale = useVisitorLocale(initialLocale);
  const tripDates = formatTripDates(story.tripStart, story.tripEnd, locale);

  return (
    <article className="archive-record">
      <div className="archive-record__index" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </div>
      <div className="archive-record__body">
        <p className="record-label">
          {translate(locale, 'published')} /{' '}
          {formatPublishedDate(story.firstPublishedAt, locale)}
          {tripDates ? ` · ${translate(locale, 'traveled')} ${tripDates}` : ''}
        </p>
        <h2>
          <Link href={`/journal/${story.slug}`}>{story.title}</Link>
        </h2>
        {story.summary ? <p>{story.summary}</p> : null}
        {story.places.length > 0 ? (
          <ul
            className="record-places"
            aria-label={translate(locale, 'storyPlaces')}
          >
            {story.places.map((place) => (
              <li key={place.id}>
                <Link href={`/places/${place.slug}`}>{place.name}</Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <Link
        className="archive-record__action"
        href={`/journal/${story.slug}`}
        aria-label={translate(locale, 'readTitle', { title: story.title })}
      >
        {translate(locale, 'read')}
      </Link>
    </article>
  );
}
