import type { Metadata } from 'next';
import { JournalContent } from '@/components/journal-content';
import { listPublishedStories } from '@/lib/content/visitor-dal';

export const metadata: Metadata = { title: 'Journal | Life in Japan' };

export default async function JournalPage() {
  const stories = await listPublishedStories();
  return <JournalContent stories={stories} />;
}
