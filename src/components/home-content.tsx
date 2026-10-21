'use client';

import { useVisitorLocale } from './visitor-locale';
import { HomePoll } from '@/components/home-poll';
import { HomePollDock } from '@/components/home-poll-dock';
import { TravelMap } from '@/components/travel-map';
import type { VisitorPoll } from '@/lib/polls/types';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

import type {
  HomeLatestStory,
  HomeMapPlace,
  HomeMapTrip,
} from '@/lib/content/visitor-types';

type HomeContentProps = {
  latestStory?: HomeLatestStory | null;
  places?: HomeMapPlace[];
  trips?: HomeMapTrip[];
  polls?: VisitorPoll[];
  locale?: VisitorLocale;
  pollResult?: string;
};

export function HomeContent({
  latestStory = null,
  places = [],
  trips = [],
  polls = [],
  locale: initialLocale = 'en',
  pollResult,
}: HomeContentProps) {
  const locale = useVisitorLocale(initialLocale);
  const messages: Record<string, string> = {
    voted: translate(locale, 'voted'),
    invalid: translate(locale, 'invalidVote'),
    unavailable: translate(locale, 'unavailablePoll'),
    limited: translate(locale, 'limitedVote'),
  };
  return (
    <>
      {pollResult && messages[pollResult] ? (
        <p className="notice home-notice" role="status">
          {messages[pollResult]}
        </p>
      ) : null}
      <section className="hero home-screen" id="map">
        {polls.length > 0 ? (
          <HomePollDock
            title={polls[0].question}
            label={translate(locale, 'nextDestination')}
          >
            {polls.map((poll) => (
              <HomePoll key={poll.id} poll={poll} locale={locale} />
            ))}
          </HomePollDock>
        ) : null}
        <TravelMap
          places={places}
          trips={trips}
          latestStory={latestStory}
          locale={locale}
        />
      </section>
    </>
  );
}
