import { HomeContent } from '@/components/home-content';
import { getHomeJournalData } from '@/lib/content/visitor-dal';
import { requireUser } from '@/lib/auth/dal';
import { listCurrentVisitorPolls } from '@/lib/polls/visitor-dal';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireUser();
  const [journal, polls, parameters] = await Promise.all([
    getHomeJournalData(),
    listCurrentVisitorPolls(profile),
    searchParams,
  ]);
  return (
    <HomeContent
      latestStory={journal.latestStory}
      places={journal.places}
      trips={journal.trips}
      polls={polls}
      pollResult={
        typeof parameters.pollResult === 'string'
          ? parameters.pollResult
          : undefined
      }
    />
  );
}
