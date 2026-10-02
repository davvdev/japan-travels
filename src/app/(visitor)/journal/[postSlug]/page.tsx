import Link from 'next/link';
import { notFound } from 'next/navigation';

import { StoryMedia } from '@/components/story-media';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';
import { contentSlugSchema } from '@/lib/content/schemas';
import { getPublishedStoryBySlug } from '@/lib/content/visitor-dal';
import {
  formatPublishedDate,
  formatTripDates,
} from '@/lib/content/visitor-format';

export default async function StoryPage(
  props: PageProps<'/journal/[postSlug]'>,
) {
  const parsedSlug = contentSlugSchema.safeParse((await props.params).postSlug);

  if (!parsedSlug.success) notFound();

  const story = await getPublishedStoryBySlug(parsedSlug.data);

  if (!story) notFound();

  const locale = await getVisitorLocale();
  const tripDates = formatTripDates(
    story.post.tripStart,
    story.post.tripEnd,
    locale,
  );

  return (
    <article className="visitor-story story-preview">
      <nav
        className="record-breadcrumbs"
        aria-label={translate(locale, 'storyBreadcrumb')}
      >
        <Link href="/journal">{translate(locale, 'journal')}</Link>
        <span aria-hidden="true">/</span>
        <span>{story.post.title}</span>
      </nav>

      <header className="story-preview__hero">
        <p className="eyebrow">
          {translate(locale, 'published')} /{' '}
          {formatPublishedDate(story.post.firstPublishedAt, locale)}
        </p>
        <h1>{story.post.title}</h1>
        {tripDates ? (
          <p className="story-preview__date">
            {translate(locale, 'traveled')} {tripDates}
          </p>
        ) : null}
        {story.post.summary ? (
          <p className="story-preview__summary">{story.post.summary}</p>
        ) : null}
        {story.post.places.length > 0 ? (
          <ul
            className="story-place-index"
            aria-label={translate(locale, 'storyPlaces')}
          >
            {story.post.places.map((place) => {
              const firstSection = story.sections.find(
                (section) => section.place?.id === place.id,
              );

              return firstSection ? (
                <li key={place.id}>
                  <a href={`#${firstSection.anchor}`}>{place.name}</a>
                </li>
              ) : null;
            })}
          </ul>
        ) : null}
      </header>

      <div className="story-preview__sections">
        {story.sections.map((section, index) => (
          <section
            className="story-preview__section"
            id={section.anchor}
            key={section.id}
          >
            <header>
              <p className="eyebrow">
                {translate(locale, 'section')}{' '}
                {String(index + 1).padStart(2, '0')}
              </p>
              <h2>{section.heading}</h2>
              {section.place ? (
                <p className="place-label">
                  <Link href={`/places/${section.place.slug}`}>
                    {section.place.name}
                    {section.place.region
                      ? ` · ${section.place.region}`
                      : ''} · {section.place.countryCode}
                  </Link>
                </p>
              ) : null}
            </header>

            {section.body ? (
              <p className="story-preview__body">{section.body}</p>
            ) : null}

            <StoryMedia media={section.media} locale={locale} />
          </section>
        ))}
      </div>
    </article>
  );
}
