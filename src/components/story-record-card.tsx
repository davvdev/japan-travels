import Link from 'next/link';

import {
  formatPublishedDate,
  formatTripDates,
} from '@/lib/content/visitor-format';
import type { VisitorStorySummary } from '@/lib/content/visitor-types';

export function StoryRecordCard({
  index,
  story,
}: {
  index: number;
  story: VisitorStorySummary;
}) {
  const tripDates = formatTripDates(story.tripStart, story.tripEnd);

  return (
    <article className="archive-record">
      <div className="archive-record__index" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </div>
      <div className="archive-record__body">
        <p className="record-label">
          Published / {formatPublishedDate(story.firstPublishedAt)}
          {tripDates ? ` · Traveled ${tripDates}` : ''}
        </p>
        <h2>
          <Link href={`/journal/${story.slug}`}>{story.title}</Link>
        </h2>
        {story.summary ? <p>{story.summary}</p> : null}
        {story.places.length > 0 ? (
          <ul className="record-places" aria-label="Places in this story">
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
        aria-label={`Read ${story.title}`}
      >
        Read →
      </Link>
    </article>
  );
}
