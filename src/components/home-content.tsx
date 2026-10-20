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
};

export function HomeContent({
  latestStory = null,
  places = [],
  trips = [],
  polls = [],
  locale = 'en',
}: HomeContentProps) {
  return (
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
  );
}
