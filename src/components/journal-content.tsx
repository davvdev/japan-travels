'use client';
import Link from 'next/link';
import { StoryRecordCard } from './story-record-card';
import { useVisitorLocale } from './visitor-locale';
import { translate } from '@/lib/i18n/messages';
import type { VisitorStorySummary } from '@/lib/content/visitor-types';

export function JournalContent({
  stories: allStories,
  filter,
}: {
  stories: VisitorStorySummary[];
  filter: 'all' | 'travels' | 'entries';
}) {
  const locale = useVisitorLocale();
  const stories = allStories.filter((story) =>
    filter === 'all'
      ? true
      : filter === 'travels'
        ? story.places.length > 0
        : story.places.length === 0,
  );
  const filters = [
    { value: 'all', label: 'filterAll' },
    { value: 'travels', label: 'filterTravels' },
    { value: 'entries', label: 'filterEntries' },
  ] as const;

  return (
    <div className="archive-page">
      <header className="page-intro">
        <div>
          <h1>{translate(locale, 'journalTitle')}</h1>
          <nav
            className="journal-filters"
            aria-label={translate(locale, 'filterJournal')}
          >
            {filters.map(({ value, label }) => (
              <Link
                key={value}
                href={value === 'all' ? '/journal' : `/journal?filter=${value}`}
                aria-current={filter === value ? 'page' : undefined}
                scroll={false}
              >
                {translate(locale, label)}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {stories.length > 0 ? (
        <div className="archive-list">
          {stories.map((story, index) => (
            <StoryRecordCard
              index={index}
              key={story.id}
              story={story}
              locale={locale}
            />
          ))}
        </div>
      ) : (
        <div className="directory-empty">
          <p className="eyebrow">{translate(locale, 'emptyJournal')}</p>
          <p>
            {translate(
              locale,
              filter === 'all' ? 'emptyJournalBody' : 'emptyJournalFilter',
            )}
          </p>
        </div>
      )}
    </div>
  );
}
