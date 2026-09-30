import type { Metadata } from 'next';

import { StoryRecordCard } from '@/components/story-record-card';
import { listPublishedStories } from '@/lib/content/visitor-dal';

export const metadata: Metadata = {
  title: 'Journal | Davidoko',
};

export default async function JournalPage() {
  const stories = await listPublishedStories();

  return (
    <div className="archive-page">
      <header className="page-intro">
        <span
          className="display-kanji page-intro__kanji"
          lang="ja"
          aria-hidden="true"
        >
          記録
        </span>
        <div>
          <p className="eyebrow">Journal / Published records</p>
          <h1>Stories in travel order.</h1>
        </div>
        <p>
          Every published entry, newest first. Location links lead to each
          city’s own record.
        </p>
      </header>

      {stories.length > 0 ? (
        <div className="archive-list">
          {stories.map((story, index) => (
            <StoryRecordCard index={index} key={story.id} story={story} />
          ))}
        </div>
      ) : (
        <div className="directory-empty">
          <p className="eyebrow">Archive standing by</p>
          <p>The first published field record will appear here.</p>
        </div>
      )}
    </div>
  );
}
