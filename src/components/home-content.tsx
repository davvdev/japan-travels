import Link from 'next/link';

const placeNames = ['Tokyo', 'Kyoto', 'Nara'];

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
    </span>
  );
}

function MapStudy() {
  return (
    <div className="map-study" aria-label="Future travel map preview">
      <div className="map-study__wash map-study__wash--one" />
      <div className="map-study__wash map-study__wash--two" />
      <svg
        className="map-study__route"
        viewBox="0 0 440 320"
        role="img"
        aria-label="An abstract route connecting three places"
      >
        <path d="M88 242 C 138 212, 129 156, 208 152 S 289 91, 354 70" />
        <circle cx="88" cy="242" r="6" />
        <circle cx="208" cy="152" r="6" />
        <circle cx="354" cy="70" r="6" />
      </svg>
      <div className="map-study__places" aria-hidden="true">
        {placeNames.map((place, index) => (
          <span
            key={place}
            className={`map-study__place map-study__place--${index + 1}`}
          >
            {place}
          </span>
        ))}
      </div>
      <div className="map-study__caption">
        <span>Map study</span>
        <span>日本</span>
      </div>
    </div>
  );
}

type HomeContentProps = {
  email: string;
  role: 'admin' | 'visitor';
  signOutAction: () => Promise<void>;
};

export function HomeContent({ email, role, signOutAction }: HomeContentProps) {
  return (
    <main className="site-shell">
      <header className="site-header">
        <Link
          className="brand"
          href="/"
          aria-label="Abroad in Japan with David home"
        >
          <BrandMark />
          <span>
            <strong>Abroad in Japan</strong>
            <small>with David</small>
          </span>
        </Link>
        <div className="account-nav">
          <span className="privacy-label">
            <span aria-hidden="true" /> Private journal
          </span>
          {role === 'admin' ? <Link href="/admin">Admin</Link> : null}
          <form action={signOutAction}>
            <button className="text-button" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero__copy">
          <p className="eyebrow">A quiet record of places and days</p>
          <h1>Stories from the road, kept close.</h1>
          <p className="hero__lede">
            A private space for photographs, small observations, and the people
            I meet while traveling through Japan.
          </p>
          <div className="hero__actions" aria-label="Access status">
            <span className="status-pill">Invitation accepted</span>
            <p>Signed in as {email}</p>
          </div>
        </div>
        <MapStudy />
      </section>

      <section className="content-preview" aria-labelledby="preview-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The journal</p>
            <h2 id="preview-heading">Made for wandering slowly.</h2>
          </div>
          <p>
            Browse by place, follow each trip in order, or help choose where the
            journey goes next.
          </p>
        </div>

        <div className="preview-grid">
          <article className="preview-card preview-card--sakura">
            <p className="preview-card__number">01</p>
            <div>
              <p className="preview-card__label">Places</p>
              <h3>A map of visited cities</h3>
              <p>
                Each marker opens its own collection of stories and photographs.
              </p>
            </div>
          </article>
          <article className="preview-card preview-card--sky">
            <p className="preview-card__number">02</p>
            <div>
              <p className="preview-card__label">Journal</p>
              <h3>Days in their natural order</h3>
              <p>
                Multi-city stories stay together while every place remains easy
                to find.
              </p>
            </div>
          </article>
          <article className="preview-card preview-card--matcha">
            <p className="preview-card__number">03</p>
            <div>
              <p className="preview-card__label">Next stop</p>
              <h3>A small vote among friends</h3>
              <p>
                Invited visitors can help shape a future day trip or
                destination.
              </p>
            </div>
          </article>
        </div>
      </section>

      <footer className="site-footer">
        <p>Abroad in Japan with David</p>
        <p>Private by invitation · Built for friends and family</p>
      </footer>
    </main>
  );
}
