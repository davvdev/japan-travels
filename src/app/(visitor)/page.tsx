import { HomeContent } from '@/components/home-content';
import { getHomeJournalData } from '@/lib/content/visitor-dal';
import { requireUser } from '@/lib/auth/dal';
import { listOpenVisitorPolls } from '@/lib/polls/visitor-dal';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireUser();
  const [journal, polls, parameters] = await Promise.all([
    getHomeJournalData(),
    listOpenVisitorPolls(profile),
    searchParams,
  ]);
  const result = parameters.pollResult;
  const messages: Record<string, string> = {
    voted: 'Your choice is recorded. You can change it while voting is open.',
    invalid: 'Choose one destination before submitting your vote.',
    unavailable: 'That poll has closed or is no longer available.',
    limited: 'Please wait a minute before changing your vote again.',
  };

  return (
    <>
      {typeof result === 'string' && messages[result] ? (
        <p className="notice home-notice" role="status">
          {messages[result]}
        </p>
      ) : null}
      <HomeContent
        latestStory={journal.latestStory}
        places={journal.places}
        polls={polls.filter((poll) => poll.state === 'open')}
      />
    </>
  );
}
