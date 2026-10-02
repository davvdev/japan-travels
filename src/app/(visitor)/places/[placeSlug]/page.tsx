import Link from 'next/link';
import { notFound } from 'next/navigation';

import { StoryMedia } from '@/components/story-media';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';
import { contentSlugSchema } from '@/lib/content/schemas';
import { getPublishedPlaceBySlug } from '@/lib/content/visitor-dal';
import { countryName, formatPublishedDate } from '@/lib/content/visitor-format';

export default async function PlacePage(
  props: PageProps<'/places/[placeSlug]'>,
) {
  const parsedSlug = contentSlugSchema.safeParse(
    (await props.params).placeSlug,
  );

  if (!parsedSlug.success) notFound();

  const result = await getPublishedPlaceBySlug(parsedSlug.data);

  if (!result) notFound();

  const { entries, place } = result;
  const locale = await getVisitorLocale();

  return (
    <div className="place-page">
      <nav
        className="record-breadcrumbs"
        aria-label={translate(locale, 'placeBreadcrumb')}
      >
        <Link href="/places">{translate(locale, 'places')}</Link>
        <span aria-hidden="true">/</span>
        <span>{place.name}</span>
      </nav>

      <header className="place-page__hero">
        <div>
          <p className="eyebrow">
            {[place.region, countryName(place.countryCode, locale)]
              .filter(Boolean)
              .join(' / ')}
          </p>
          <h1>{place.name}</h1>
        </div>
        <div className="place-page__index">
          <span>{translate(locale, 'fieldRecords')}</span>
          <strong>{String(place.storyCount).padStart(2, '0')}</strong>
          {place.summary ? <p>{place.summary}</p> : null}
        </div>
      </header>

      <div className="place-entry-list">
        {entries.map((entry, index) => (
          <article
            className="place-entry"
            id={`${entry.story.slug}-${entry.anchor}`}
            key={entry.id}
          >
            <header>
              <div className="place-entry__number" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </div>
              <div>
                <p className="record-label">
                  {entry.story.title} /{' '}
                  {formatPublishedDate(entry.story.firstPublishedAt, locale)}
                </p>
                <h2>{entry.heading}</h2>
              </div>
            </header>
            {entry.body ? (
              <p className="story-preview__body">{entry.body}</p>
            ) : null}
            <StoryMedia media={entry.media} locale={locale} />
            <Link
              className="place-entry__story-link"
              href={`/journal/${entry.story.slug}#${entry.anchor}`}
            >
              {translate(locale, 'readFrom', {
                title: entry.story.title,
                place: place.name,
              })}
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
