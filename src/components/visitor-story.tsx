'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useMarkStorySeen } from './visitor-reading';
import { StoryMedia } from './story-media';
import { useVisitorLocale } from './visitor-locale';
import { translate } from '@/lib/i18n/messages';
import {
  formatPublishedDate,
  formatTripDates,
} from '@/lib/content/visitor-format';
import type { VisitorStory as Story } from '@/lib/content/visitor-types';

export function VisitorStory({ story }: { story: Story }) {
  const locale = useVisitorLocale();
  const markSeen = useMarkStorySeen();
  useEffect(() => {
    markSeen(story.post.id);
  }, [markSeen, story.post.id]);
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
