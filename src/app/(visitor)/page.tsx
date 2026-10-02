import { HomeContent } from '@/components/home-content';
import { getHomeJournalData } from '@/lib/content/visitor-dal';
import { requireUser } from '@/lib/auth/dal';
import { listOpenVisitorPolls } from '@/lib/polls/visitor-dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireUser();
  const locale = await getVisitorLocale();
  const [journal, polls, parameters] = await Promise.all([
    getHomeJournalData(),
    listOpenVisitorPolls(profile),
    searchParams,
  ]);
  const result = parameters.pollResult;
  const messages: Record<string, string> = {
    voted: translate(locale, 'voted'),
    invalid: translate(locale, 'invalidVote'),
    unavailable: translate(locale, 'unavailablePoll'),
    limited: translate(locale, 'limitedVote'),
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
        locale={locale}
      />
    </>
  );
}
