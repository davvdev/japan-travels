import Link from 'next/link';
import type { CSSProperties } from 'react';

import type {
  HomeLatestStory,
  HomeMapPlace,
} from '@/lib/content/visitor-types';

function markerPosition(place: HomeMapPlace): CSSProperties {
  const japanBounds = {
    north: 46,
    east: 146,
    south: 24,
    west: 123,
  };
  const left =
    ((place.longitude - japanBounds.west) /
      (japanBounds.east - japanBounds.west)) *
    100;
  const top =
    ((japanBounds.north - place.latitude) /
      (japanBounds.north - japanBounds.south)) *
    100;

  return {
    left: `${Math.min(94, Math.max(6, left))}%`,
    top: `${Math.min(94, Math.max(6, top))}%`,
  };
}

function MapStudy({ places }: { places: HomeMapPlace[] }) {
  return (
    <div className="map-study" aria-label="Published travel locations in Japan">
      <div className="map-study__coordinates" aria-hidden="true">
        <span>46°00′ N</span>
        <span>24°00′ N</span>
      </div>
      <svg
        className="map-study__map"
        viewBox="0 0 1200 720"
        role="img"
        aria-label="A schematic map of the Japanese archipelago"
      >
        <defs>
          <pattern
            id="davidoko-grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path d="M 40 0 L 0 0 0 40" />
          </pattern>
        </defs>
        <rect className="map-study__grid" width="1200" height="720" />
        <g className="map-study__islands">
          <path d="M918 55l82 7 67 34-3 47-52 36-72-5-42-35 10-46z" />
          <path d="M900 182l48 16 12 39-37 57-36 46-41 49-60 45-63 31-60 35-64 21-52-3-26-25 25-28 64-21 59-36 52-41 56-50 43-50 33-57 16-40z" />
          <path d="M602 510l52 3 36 20-25 23-61 7-38-14z" />
          <path d="M500 507l42 19-8 35-42 43-49 12-34-26 21-34 30-32z" />
          <path d="M291 634l15 7-8 12-18-2-5-10z" />
          <path d="M181 676l11 5-6 9-13-1-4-7z" />
        </g>
        <path
          className="map-study__trace"
          d="M1000 119C921 210 873 301 760 385S561 493 449 566"
        />
      </svg>

      <ul className="map-study__places">
        {places.map((place) => (
          <li
            className="map-study__place"
            key={place.id}
            style={markerPosition(place)}
          >
            <Link
              href={`/places/${place.slug}`}
              aria-label={`View stories from ${place.name}`}
            >
              <span aria-hidden="true" />
              <strong>{place.name}</strong>
            </Link>
          </li>
        ))}
      </ul>

      {places.length === 0 ? (
        <p className="map-study__empty">No published locations yet</p>
      ) : null}

      <div className="map-study__caption">
        <span>Japan / Published records</span>
        <span>{String(places.length).padStart(2, '0')} locations</span>
      </div>
    </div>
  );
}

function formatPublishedDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(value))
    .toUpperCase();
}

function LatestRecord({ story }: { story: HomeLatestStory | null }) {
  const body = (
    <>
      <p className="record-label">
        {story
          ? `Published / ${formatPublishedDate(story.firstPublishedAt)}`
          : 'Archive standing by'}
      </p>
      <h3>{story?.title ?? 'No field record published yet.'}</h3>
      <p>
        {story?.summary ||
          'The first account from the road will appear here after it is published.'}
      </p>
      {story ? (
        <span className="record-action">Read field record →</span>
      ) : null}
    </>
  );

  return (
    <article className="latest-record">
      <div className="latest-record__index" aria-hidden="true">
        <span>RECORD</span>
        <strong>01</strong>
      </div>
      {story ? (
        <Link
          className="latest-record__body"
          href={`/journal/${story.slug}`}
          aria-label={`Read ${story.title}`}
        >
          {body}
        </Link>
      ) : (
        <div className="latest-record__body">{body}</div>
      )}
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
};

export function HomeContent({
  latestStory = null,
  places = [],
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
        <div className="hero__index">
          <span>FIELD LOG</span>
          <strong>JPN—01</strong>
          <p>
            Photographs, observations, and fragments collected while moving
            through Japan.
          </p>
        </div>
        <MapStudy places={places} />
      </section>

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
    </>
  );
}
