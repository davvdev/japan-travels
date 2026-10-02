import { HomePoll } from '@/components/home-poll';
import { TravelMap } from '@/components/travel-map';
import type { VisitorPoll } from '@/lib/polls/types';
import type { VisitorLocale } from '@/lib/i18n/messages';

import type {
  HomeLatestStory,
  HomeMapPlace,
} from '@/lib/content/visitor-types';

type HomeContentProps = {
  latestStory?: HomeLatestStory | null;
  places?: HomeMapPlace[];
  polls?: VisitorPoll[];
  locale?: VisitorLocale;
};

export function HomeContent({
  latestStory = null,
  places = [],
  polls = [],
  locale = 'en',
}: HomeContentProps) {
  return (
    <section className="hero home-screen" id="map">
      {polls.length > 0 ? (
        <div className="home-polls">
          {polls.map((poll) => (
            <HomePoll key={poll.id} poll={poll} locale={locale} />
          ))}
        </div>
      ) : null}
      <TravelMap places={places} latestStory={latestStory} locale={locale} />
    </section>
  );
}
