import type { Metadata } from 'next';
import { JournalContent } from '@/components/journal-content';
import { listPublishedStories } from '@/lib/content/visitor-dal';

export const metadata: Metadata = { title: 'Journal | Life in Japan' };

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [stories, parameters] = await Promise.all([
    listPublishedStories(),
    searchParams,
  ]);
  const filter =
    parameters.filter === 'travels' || parameters.filter === 'entries'
      ? parameters.filter
      : 'all';
  return <JournalContent stories={stories} filter={filter} />;
}
