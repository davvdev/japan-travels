import type { Metadata } from 'next';
import Link from 'next/link';

import { StoryRecordCard } from '@/components/story-record-card';
import { listPublishedStories } from '@/lib/content/visitor-dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

export const metadata: Metadata = {
  title: 'Journal | Life in Japan',
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [allStories, parameters] = await Promise.all([
    listPublishedStories(),
    searchParams,
  ]);
  const locale = await getVisitorLocale();
  const filter =
    parameters.filter === 'travels' || parameters.filter === 'entries'
      ? parameters.filter
      : 'all';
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
