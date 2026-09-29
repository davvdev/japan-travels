import { HomeContent } from '@/components/home-content';
import { getHomeJournalData } from '@/lib/content/visitor-dal';

export default async function HomePage() {
  const journal = await getHomeJournalData();

  return (
    <HomeContent latestStory={journal.latestStory} places={journal.places} />
  );
}
