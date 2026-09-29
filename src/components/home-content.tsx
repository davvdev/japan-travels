import Link from 'next/link';
import type { CSSProperties } from 'react';

import type {
  HomeLatestStory,
  HomeMapPlace,
} from '@/lib/content/visitor-types';

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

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

      <div className="map-study__places" role="list">
        {places.map((place) => (
          <div
            className="map-study__place"
            key={place.id}
            role="listitem"
            style={markerPosition(place)}
          >
            <span aria-hidden="true" />
            <strong>{place.name}</strong>
          </div>
        ))}
      </div>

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
  return (
    <article className="latest-record">
      <div className="latest-record__index" aria-hidden="true">
        <span>RECORD</span>
        <strong>01</strong>
      </div>
      <div className="latest-record__body">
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
      </div>
      <div className="latest-record__stamp" aria-hidden="true">
        <span>DAVIDOKO</span>
        <strong>どこ</strong>
        <small>PRIVATE ARCHIVE</small>
      </div>
    </article>
  );
}

type HomeContentProps = {
  email: string;
  role: 'admin' | 'visitor';
  latestStory?: HomeLatestStory | null;
  places?: HomeMapPlace[];
  signOutAction: () => Promise<void>;
};

export function HomeContent({
  email,
  role,
  latestStory = null,
  places = [],
  signOutAction,
}: HomeContentProps) {
  return (
    <main className="site-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Davidoko home">
          <BrandMark />
          <span>
            <strong>DAVIDOKO</strong>
            <small>DAVID / どこ</small>
          </span>
        </Link>
        <nav className="account-nav" aria-label="Journal navigation">
          <a href="#map">Map</a>
          <a href="#latest">Latest</a>
          <span className="privacy-label">
            <span aria-hidden="true" /> Private
          </span>
          {role === 'admin' ? <Link href="/admin">Admin</Link> : null}
          <form action={signOutAction}>
            <button className="text-button" type="submit">
              Sign out
            </button>
          </form>
        </nav>
      </header>

      <section className="hero" id="map">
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

      <footer className="site-footer">
        <p>DAVIDOKO / どこ</p>
        <p>{email} · Private by invitation</p>
      </footer>
    </main>
  );
}
