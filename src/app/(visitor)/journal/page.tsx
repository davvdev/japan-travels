import type { Metadata } from 'next';

import { StoryRecordCard } from '@/components/story-record-card';
import { listPublishedStories } from '@/lib/content/visitor-dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

export const metadata: Metadata = {
  title: 'Journal | Life in Japan',
};

export default async function JournalPage() {
  const stories = await listPublishedStories();
  const locale = await getVisitorLocale();

  return (
    <div className="archive-page">
      <header className="page-intro">
        <div>
          <p className="eyebrow">{translate(locale, 'journalEyebrow')}</p>
          <h1>{translate(locale, 'journalTitle')}</h1>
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
          <p>{translate(locale, 'emptyJournalBody')}</p>
        </div>
      )}
    </div>
  );
}
