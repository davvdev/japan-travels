'use client';
import { useSearchParams } from 'next/navigation';
import { StoryRecordCard } from './story-record-card';
import { useVisitorLocale } from './visitor-locale';
import { translate } from '@/lib/i18n/messages';
import type { VisitorStorySummary } from '@/lib/content/visitor-types';

export function JournalContent({
  stories: allStories,
}: {
  stories: VisitorStorySummary[];
}) {
  const locale = useVisitorLocale();
  const parameters = useSearchParams();
  const requested = parameters.get('filter');
  const filter =
    requested === 'travels' || requested === 'entries' ? requested : 'all';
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
              <a
                key={value}
                href={value === 'all' ? '/journal' : `/journal?filter=${value}`}
                aria-current={filter === value ? 'page' : undefined}
                onClick={(event) => {
                  // Preserve normal links for new tabs and copying. Filtering
                  // the data already on this page needs no server round trip.
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  if (filter !== value)
                    window.history.pushState(
                      null,
                      '',
                      event.currentTarget.href,
                    );
                }}
              >
                {translate(locale, label)}
              </a>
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
