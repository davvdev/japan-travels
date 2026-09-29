import Link from 'next/link';

import { savePlaceAction } from '@/app/admin/posts/actions';
import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPlaces } from '@/lib/content/admin-dal';

type PlacesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  'duplicate-place':
    'That URL or city/region identity already belongs to another place.',
  failed: 'The place could not be saved.',
  'invalid-place': 'Enter a name, a two-letter country code, and a valid URL.',
  'place-created': 'The curated place is ready to use in story sections.',
  'place-saved': 'The place was updated.',
};

function parameter(
  parameters: Record<string, string | string[] | undefined>,
  key: string,
) {
  return typeof parameters[key] === 'string' ? parameters[key] : '';
}

export default async function PlacesPage({ searchParams }: PlacesPageProps) {
  await requireAdmin();
  const [places, parameters] = await Promise.all([
    listAdminPlaces(),
    searchParams,
  ]);
  const result = parameter(parameters, 'result');
  const suggestedName = parameter(parameters, 'name');
  const suggestedRegion = parameter(parameters, 'region');
  const suggestedCountry = parameter(parameters, 'country').toUpperCase();

  return (
    <main className="admin-shell content-admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Phase 3 · geography</p>
          <h1>Places</h1>
          <p>
            Curated city-level destinations. Photo metadata can suggest these,
            but you confirm every one.
          </p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin/posts">Stories</Link>
          <Link href="/admin/media">Photo intake</Link>
          <Link href="/admin">Admin home</Link>
        </nav>
      </header>

      {result ? (
        <p
          className={`notice ${['place-created', 'place-saved'].includes(result) ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? resultMessages.failed}
        </p>
      ) : null}

      <section className="editor-panel place-create-panel">
        <div>
          <p className="eyebrow">Curate a destination</p>
          <h2>Create a place</h2>
          <p>
            Use a city or municipality—not an exact address. A matching name,
            region, and country cannot be created twice.
          </p>
        </div>
        <form
          className="editor-form editor-form--grid"
          action={savePlaceAction}
        >
          <input type="hidden" name="placeId" value="" />
          <label>
            Place name
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={suggestedName}
              placeholder="Nara"
            />
          </label>
          <label>
            Region / prefecture
            <input
              name="region"
              maxLength={100}
              defaultValue={suggestedRegion}
              placeholder="Nara"
            />
          </label>
          <label>
            Country
            <input
              name="countryCode"
              required
              pattern="[A-Za-z]{2}"
              maxLength={2}
              defaultValue={suggestedCountry || 'JP'}
            />
          </label>
          <label>
            URL <small>optional; generated from name</small>
            <input name="slug" maxLength={120} placeholder="nara" />
          </label>
          <label className="editor-form__wide">
            Short place note <small>optional</small>
            <textarea name="summary" rows={3} maxLength={1000} />
          </label>
          <label className="checkbox-field editor-form__wide">
            <input type="checkbox" name="active" defaultChecked />
            Active and available to visitor navigation
          </label>
          <button className="primary-button" type="submit">
            Create place
          </button>
        </form>
      </section>

      <section className="place-library" aria-labelledby="places-heading">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Curated catalog</p>
            <h2 id="places-heading">Available places</h2>
          </div>
          <p>{places.length} total</p>
        </div>

        {places.length === 0 ? (
          <p className="empty-state">No curated places yet.</p>
        ) : (
          <div className="place-card-grid">
            {places.map((place) => (
              <form
                className="place-edit-card editor-form"
                action={savePlaceAction}
                key={place.id}
              >
                <input type="hidden" name="placeId" value={place.id} />
                <div className="place-edit-card__heading">
                  <div>
                    <span>{place.country_code}</span>
                    <h2>{place.name}</h2>
                  </div>
                  <span
                    className={`status-tag ${place.active ? 'status-tag--published' : 'status-tag--unpublished'}`}
                  >
                    {place.active ? 'active' : 'inactive'}
                  </span>
                </div>
                <label>
                  Place name
                  <input
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={place.name}
                  />
                </label>
                <label>
                  Region / prefecture
                  <input
                    name="region"
                    maxLength={100}
                    defaultValue={place.region ?? ''}
                  />
                </label>
                <label>
                  Country
                  <input
                    name="countryCode"
                    required
                    pattern="[A-Za-z]{2}"
                    maxLength={2}
                    defaultValue={place.country_code}
                  />
                </label>
                <label>
                  URL
                  <input
                    name="slug"
                    required
                    maxLength={120}
                    defaultValue={place.slug}
                  />
                </label>
                <label>
                  Short place note
                  <textarea
                    name="summary"
                    rows={3}
                    maxLength={1000}
                    defaultValue={place.summary ?? ''}
                  />
                </label>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={place.active}
                  />
                  Active
                </label>
                <button className="secondary-button" type="submit">
                  Save place
                </button>
              </form>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
