import Link from 'next/link';
import { HomePoll } from '@/components/home-poll';
import { TravelMap } from '@/components/travel-map';
import type { VisitorPoll } from '@/lib/polls/types';

import type {
  HomeLatestStory,
  HomeMapPlace,
} from '@/lib/content/visitor-types';

function formatPublishedDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(value))
    .toUpperCase();
}

function LatestRecord({ story }: { story: HomeLatestStory }) {
  const body = (
    <>
      <p className="record-label">
        Published / {formatPublishedDate(story.firstPublishedAt)}
      </p>
      <h3>{story.title}</h3>
      {story.summary ? <p>{story.summary}</p> : null}
      <span className="record-action">Read field record →</span>
    </>
  );

  return (
    <article className="latest-record">
      <div className="latest-record__index" aria-hidden="true">
        <span>RECORD</span>
        <strong>01</strong>
      </div>
      <Link
        className="latest-record__body"
        href={`/journal/${story.slug}`}
        aria-label={`Read ${story.title}`}
      >
        {body}
      </Link>
      <div className="latest-record__stamp" aria-hidden="true">
        <span>DAVIDOKO</span>
        <strong>どこ</strong>
        <small>PRIVATE ARCHIVE</small>
      </div>
    </article>
  );
}

type HomeContentProps = {
  latestStory?: HomeLatestStory | null;
  places?: HomeMapPlace[];
  polls?: VisitorPoll[];
};

export function HomeContent({
  latestStory = null,
  places = [],
  polls = [],
}: HomeContentProps) {
  return (
    <>
      <section className="hero" id="map">
        <span
          className="display-kanji hero__kanji"
          lang="ja"
          aria-hidden="true"
        >
          旅
        </span>
        <div className="hero__copy">
          <p className="eyebrow">Private travel record / Japan</p>
          <h1>
            A record of places <span>and the days between.</span>
          </h1>
        </div>
        {polls.length > 0 ? (
          <div className="home-polls">
            {polls.map((poll) => (
              <HomePoll key={poll.id} poll={poll} />
            ))}
          </div>
        ) : null}
        <TravelMap places={places} />
      </section>

      {latestStory ? (
        <section
          className="content-preview"
          id="latest"
          aria-labelledby="latest-heading"
        >
          <span
            className="display-kanji content-preview__kanji"
            lang="ja"
            aria-hidden="true"
          >
            最新
          </span>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Latest transmission</p>
              <h2 id="latest-heading">Most recent field record.</h2>
            </div>
            <p>
              One entry at a time. Older stories remain connected to the cities
              marked above.
            </p>
          </div>
          <LatestRecord story={latestStory} />
        </section>
      ) : null}
    </>
  );
}
