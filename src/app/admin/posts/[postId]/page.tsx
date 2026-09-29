import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  addVideoAction,
  attachPhotoAction,
  moveMediaAction,
  moveSectionAction,
  publishPostAction,
  removeMediaAction,
  removeSectionAction,
  saveSectionAction,
  unpublishPostAction,
  updateMediaAction,
  updatePostAction,
} from '@/app/admin/posts/actions';
import { requireAdmin } from '@/lib/auth/dal';
import { getPostEditorDTO, type AvailablePhoto } from '@/lib/content/admin-dal';
import { contentIdSchema } from '@/lib/content/schemas';
import { youtubeEmbedUrl } from '@/lib/content/youtube';

type PostEditorPageProps = {
  params: Promise<{ postId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  'alt-required': 'Published media must keep meaningful alt text.',
  'draft-created': 'The private draft is ready to build.',
  'duplicate-anchor': 'Each section needs a unique link within this story.',
  'duplicate-slug': 'That story URL is already in use.',
  failed: 'That change could not be saved. Try again.',
  'invalid-media': 'The photo or video details were invalid.',
  'invalid-photo': 'Choose a section and valid photo details.',
  'invalid-post': 'Check the title, URL, summary, and trip dates.',
  'invalid-section': 'Check the section heading, link, body, and place.',
  'invalid-video': 'Enter a supported YouTube URL or 11-character video ID.',
  'media-moved': 'The media order was updated.',
  'media-removed': 'The media item was removed from the story.',
  'media-saved': 'The media details were saved.',
  'photo-attached':
    'The photo was attached and its temporary precise GPS was removed.',
  'photo-attach-failed': 'The selected intake photo could not be attached.',
  'post-saved': 'The story details were saved.',
  'publish-alt-required':
    'Add alt text to every photo and video before publishing.',
  'publish-failed': 'The story could not be published.',
  'publish-media-required':
    'Add at least one photo or video before publishing.',
  'publish-section-required': 'Add at least one section before publishing.',
  'published-again':
    'The story is published again. No second publication event was created.',
  'published-first':
    'The story is published. Its one-time publication event was created.',
  'section-created': 'The story section was created.',
  'section-moved': 'The section order was updated.',
  'section-removed':
    'The section was removed. Its photos returned to private intake.',
  'section-saved': 'The story section was saved.',
  unpublished:
    'The story is now hidden from visitors; its first-publication record remains.',
  'unpublish-required':
    'Unpublish this story before removing sections, photos, or videos.',
  'video-added': 'The YouTube video was added to the section.',
};

const successResults = new Set([
  'draft-created',
  'media-moved',
  'media-removed',
  'media-saved',
  'photo-attached',
  'post-saved',
  'published-again',
  'published-first',
  'section-created',
  'section-moved',
  'section-removed',
  'section-saved',
  'unpublished',
  'video-added',
]);

function groupAvailablePhotos(photos: AvailablePhoto[]) {
  const groups = new Map<string, { label: string; photos: AvailablePhoto[] }>();

  for (const photo of photos) {
    const parts = [
      photo.suggestedCity,
      photo.suggestedRegion,
      photo.suggestedCountryCode,
    ].filter(Boolean);
    const label = parts.length > 0 ? parts.join(' · ') : 'Needs a place review';
    const key = parts.join('|').toLowerCase() || 'unassigned';
    const group = groups.get(key) ?? { label, photos: [] };
    group.photos.push(photo);
    groups.set(key, group);
  }

  return [...groups.values()];
}

function suggestedPlaceHref(photo: AvailablePhoto) {
  const query = new URLSearchParams();

  if (photo.suggestedCity) query.set('name', photo.suggestedCity);
  if (photo.suggestedRegion) query.set('region', photo.suggestedRegion);
  if (photo.suggestedCountryCode) {
    query.set('country', photo.suggestedCountryCode);
  }

  return `/admin/places?${query.toString()}`;
}

function formatCaptured(value: string | null) {
  if (!value) return 'Capture time unavailable';

  return value.replace('T', ' ');
}

export default async function PostEditorPage({
  params,
  searchParams,
}: PostEditorPageProps) {
  await requireAdmin();
  const parsedId = contentIdSchema.safeParse((await params).postId);

  if (!parsedId.success) {
    notFound();
  }

  const [editor, parameters] = await Promise.all([
    getPostEditorDTO(parsedId.data),
    searchParams,
  ]);

  if (!editor) {
    notFound();
  }

  const result =
    typeof parameters.result === 'string' ? parameters.result : null;
  const photoGroups = groupAvailablePhotos(editor.availablePhotos);
  const published = editor.post.state === 'published';

  return (
    <main className="admin-shell content-admin-shell story-editor-shell">
      <header className="admin-header admin-header--compact story-editor-header">
        <div>
          <div className="editor-title-line">
            <p className="eyebrow">Story editor</p>
            <span className={`status-tag status-tag--${editor.post.state}`}>
              {editor.post.state}
            </span>
          </div>
          <h1>{editor.post.title}</h1>
          <p>
            Build ordered, place-linked sections from sanitized intake photos.
          </p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin/posts">All stories</Link>
          <Link href="/admin/places">Places</Link>
          <Link href={`/admin/posts/${editor.post.id}/preview`}>Preview</Link>
        </nav>
      </header>

      {result ? (
        <p
          className={`notice ${successResults.has(result) ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? resultMessages.failed}
        </p>
      ) : null}

      <section className="publish-bar" aria-label="Publication controls">
        <div>
          <span className={`status-tag status-tag--${editor.post.state}`}>
            {editor.post.state}
          </span>
          <div>
            <strong>
              {published
                ? 'Visible to active invited visitors'
                : 'Hidden from visitors'}
            </strong>
            <small>
              {editor.publicationEventCreatedAt
                ? 'The one-time publication event already exists.'
                : 'The first publish will create one notification event for Phase 5.'}
            </small>
          </div>
        </div>
        <div className="publish-bar__actions">
          <Link
            className="secondary-button button-link"
            href={`/admin/posts/${editor.post.id}/preview`}
          >
            Preview story
          </Link>
          {published ? (
            <form action={unpublishPostAction}>
              <input type="hidden" name="postId" value={editor.post.id} />
              <button className="danger-button" type="submit">
                Unpublish
              </button>
            </form>
          ) : (
            <form action={publishPostAction}>
              <input type="hidden" name="postId" value={editor.post.id} />
              <button className="primary-button" type="submit">
                {editor.post.first_published_at ? 'Publish again' : 'Publish'}
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="editor-panel story-details-panel">
        <div>
          <p className="eyebrow">Story information</p>
          <h2>Title, introduction, and dates</h2>
          <p>
            These details shape the journal card and the beginning of the full
            story.
          </p>
        </div>
        <form
          className="editor-form editor-form--grid"
          action={updatePostAction}
        >
          <input type="hidden" name="postId" value={editor.post.id} />
          <label className="editor-form__wide">
            Story title
            <input
              name="title"
              required
              maxLength={160}
              defaultValue={editor.post.title}
            />
          </label>
          <label className="editor-form__wide">
            URL
            <div className="input-prefix">
              <span>/journal/</span>
              <input
                name="slug"
                required
                maxLength={180}
                defaultValue={editor.post.slug}
              />
            </div>
          </label>
          <label>
            Trip start
            <input
              type="date"
              name="tripStart"
              defaultValue={editor.post.trip_start ?? ''}
            />
          </label>
          <label>
            Trip end
            <input
              type="date"
              name="tripEnd"
              defaultValue={editor.post.trip_end ?? ''}
            />
          </label>
          <label className="editor-form__wide">
            Short introduction
            <textarea
              name="summary"
              rows={4}
              maxLength={500}
              defaultValue={editor.post.summary}
              placeholder="A short note for the story card and opening."
            />
          </label>
          <button className="secondary-button" type="submit">
            Save story details
          </button>
        </form>
      </section>

      <section className="section-builder" aria-labelledby="sections-heading">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Ordered narrative</p>
            <h2 id="sections-heading">Story sections</h2>
          </div>
          <p>
            Each city gets its own anchored section, so future place pages can
            link directly here.
          </p>
        </div>

        {editor.sections.length === 0 ? (
          <p className="empty-state">
            Add the first section below. A place is optional until you have
            confirmed the metadata suggestion.
          </p>
        ) : (
          <div className="story-section-list">
            {editor.sections.map((section, sectionIndex) => (
              <article className="story-section-editor" key={section.id}>
                <header className="story-section-editor__header">
                  <div>
                    <span>Section {sectionIndex + 1}</span>
                    <h3>{section.heading}</h3>
                    <p>
                      {section.place
                        ? `${section.place.name}${section.place.region ? ` · ${section.place.region}` : ''}`
                        : 'No curated place yet'}
                    </p>
                  </div>
                  <div className="order-actions" aria-label="Section order">
                    <form action={moveSectionAction}>
                      <input
                        type="hidden"
                        name="postId"
                        value={editor.post.id}
                      />
                      <input
                        type="hidden"
                        name="sectionId"
                        value={section.id}
                      />
                      <input type="hidden" name="direction" value="-1" />
                      <button
                        className="icon-button"
                        type="submit"
                        disabled={sectionIndex === 0}
                        aria-label={`Move ${section.heading} up`}
                      >
                        ↑
                      </button>
                    </form>
                    <form action={moveSectionAction}>
                      <input
                        type="hidden"
                        name="postId"
                        value={editor.post.id}
                      />
                      <input
                        type="hidden"
                        name="sectionId"
                        value={section.id}
                      />
                      <input type="hidden" name="direction" value="1" />
                      <button
                        className="icon-button"
                        type="submit"
                        disabled={sectionIndex === editor.sections.length - 1}
                        aria-label={`Move ${section.heading} down`}
                      >
                        ↓
                      </button>
                    </form>
                  </div>
                </header>

                <form
                  className="editor-form editor-form--grid section-details-form"
                  action={saveSectionAction}
                >
                  <input type="hidden" name="postId" value={editor.post.id} />
                  <input type="hidden" name="sectionId" value={section.id} />
                  <label>
                    Heading
                    <input
                      name="heading"
                      required
                      maxLength={160}
                      defaultValue={section.heading}
                    />
                  </label>
                  <label>
                    Direct link
                    <input
                      name="anchor"
                      required
                      maxLength={120}
                      defaultValue={section.anchor}
                    />
                  </label>
                  <label className="editor-form__wide">
                    Curated place
                    <select
                      name="placeId"
                      defaultValue={section.place_id ?? ''}
                    >
                      <option value="">No place assigned</option>
                      {editor.places.map((place) => (
                        <option value={place.id} key={place.id}>
                          {place.name}
                          {place.region ? ` · ${place.region}` : ''} ·{' '}
                          {place.country_code}
                          {place.active ? '' : ' (inactive)'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="editor-form__wide">
                    Written notes <small>optional</small>
                    <textarea
                      name="body"
                      rows={7}
                      maxLength={50000}
                      defaultValue={section.body}
                      placeholder="What happened here?"
                    />
                  </label>
                  <button className="secondary-button" type="submit">
                    Save section
                  </button>
                </form>

                <div className="section-danger-row">
                  <span>
                    /journal/{editor.post.slug}#{section.anchor}
                  </span>
                  <form action={removeSectionAction}>
                    <input type="hidden" name="postId" value={editor.post.id} />
                    <input type="hidden" name="sectionId" value={section.id} />
                    <button
                      className="text-button text-button--danger"
                      type="submit"
                      disabled={published}
                      title={
                        published
                          ? 'Unpublish before removing a section'
                          : undefined
                      }
                    >
                      Remove section
                    </button>
                  </form>
                </div>

                <section
                  className="section-media"
                  aria-labelledby={`media-${section.id}`}
                >
                  <div className="subsection-heading">
                    <div>
                      <p className="eyebrow">Photo and video sequence</p>
                      <h4 id={`media-${section.id}`}>Section media</h4>
                    </div>
                    <span>{section.media.length} items</span>
                  </div>

                  {section.media.length === 0 ? (
                    <p className="empty-state empty-state--compact">
                      Attach an intake photo below or add a YouTube video.
                    </p>
                  ) : (
                    <div className="section-media-list">
                      {section.media.map((item, mediaIndex) => (
                        <article className="attached-media-card" key={item.id}>
                          <div className="attached-media-card__visual">
                            {item.photo ? (
                              <Image
                                src={`/api/admin/media/${item.photo.ingestId}/preview?size=thumbnail`}
                                alt=""
                                width={item.photo.width}
                                height={item.photo.height}
                                sizes="(max-width: 720px) 100vw, 320px"
                                unoptimized
                              />
                            ) : item.video ? (
                              <iframe
                                src={youtubeEmbedUrl(item.video)}
                                title={item.alt_text || 'YouTube video preview'}
                                loading="lazy"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowFullScreen
                              />
                            ) : (
                              <div className="media-card-placeholder">
                                Incomplete
                              </div>
                            )}
                            <span>{item.kind}</span>
                          </div>
                          <div className="attached-media-card__editor">
                            <div className="attached-media-card__order">
                              <span>Item {mediaIndex + 1}</span>
                              <div className="order-actions">
                                <form action={moveMediaAction}>
                                  <input
                                    type="hidden"
                                    name="postId"
                                    value={editor.post.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="mediaId"
                                    value={item.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="direction"
                                    value="-1"
                                  />
                                  <button
                                    className="icon-button"
                                    type="submit"
                                    disabled={mediaIndex === 0}
                                    aria-label={`Move item ${mediaIndex + 1} up`}
                                  >
                                    ↑
                                  </button>
                                </form>
                                <form action={moveMediaAction}>
                                  <input
                                    type="hidden"
                                    name="postId"
                                    value={editor.post.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="mediaId"
                                    value={item.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="direction"
                                    value="1"
                                  />
                                  <button
                                    className="icon-button"
                                    type="submit"
                                    disabled={
                                      mediaIndex === section.media.length - 1
                                    }
                                    aria-label={`Move item ${mediaIndex + 1} down`}
                                  >
                                    ↓
                                  </button>
                                </form>
                              </div>
                            </div>
                            <form
                              className="editor-form"
                              action={updateMediaAction}
                            >
                              <input
                                type="hidden"
                                name="postId"
                                value={editor.post.id}
                              />
                              <input
                                type="hidden"
                                name="mediaId"
                                value={item.id}
                              />
                              <label>
                                Alt text
                                <textarea
                                  name="altText"
                                  rows={3}
                                  maxLength={500}
                                  required={published}
                                  defaultValue={item.alt_text}
                                  placeholder="Describe what someone who cannot see it should know."
                                />
                              </label>
                              <label>
                                Caption <small>optional</small>
                                <textarea
                                  name="caption"
                                  rows={2}
                                  maxLength={500}
                                  defaultValue={item.caption ?? ''}
                                />
                              </label>
                              <div className="inline-actions">
                                <button className="text-button" type="submit">
                                  Save details
                                </button>
                              </div>
                            </form>
                            <form action={removeMediaAction}>
                              <input
                                type="hidden"
                                name="postId"
                                value={editor.post.id}
                              />
                              <input
                                type="hidden"
                                name="mediaId"
                                value={item.id}
                              />
                              <button
                                className="text-button text-button--danger"
                                type="submit"
                                disabled={published}
                                title={
                                  published
                                    ? 'Unpublish before removing media'
                                    : undefined
                                }
                              >
                                Remove from story
                              </button>
                            </form>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  <details className="video-adder">
                    <summary>Add an unlisted YouTube video</summary>
                    <form className="editor-form" action={addVideoAction}>
                      <input
                        type="hidden"
                        name="postId"
                        value={editor.post.id}
                      />
                      <input
                        type="hidden"
                        name="sectionId"
                        value={section.id}
                      />
                      <label>
                        YouTube URL or video ID
                        <input
                          name="youtubeUrl"
                          required
                          maxLength={500}
                          placeholder="https://youtu.be/…"
                        />
                      </label>
                      <label>
                        Alt text
                        <textarea
                          name="altText"
                          rows={2}
                          maxLength={500}
                          placeholder="A video showing…"
                        />
                      </label>
                      <label>
                        Caption <small>optional</small>
                        <textarea name="caption" rows={2} maxLength={500} />
                      </label>
                      <p className="privacy-note">
                        Unlisted is not private: anyone with the YouTube link
                        can reshare it outside this journal.
                      </p>
                      <button className="secondary-button" type="submit">
                        Add video
                      </button>
                    </form>
                  </details>
                </section>
              </article>
            ))}
          </div>
        )}

        <details
          className="add-section-panel"
          open={editor.sections.length === 0}
        >
          <summary>Add a story section</summary>
          <form
            className="editor-form editor-form--grid"
            action={saveSectionAction}
          >
            <input type="hidden" name="postId" value={editor.post.id} />
            <input type="hidden" name="sectionId" value="" />
            <label>
              Heading
              <input
                name="heading"
                required
                maxLength={160}
                placeholder="Morning in Nara"
              />
            </label>
            <label>
              Direct link <small>optional; generated from heading</small>
              <input
                name="anchor"
                maxLength={120}
                placeholder="morning-in-nara"
              />
            </label>
            <label className="editor-form__wide">
              Curated place
              <select name="placeId" defaultValue="">
                <option value="">No place assigned</option>
                {editor.places.map((place) => (
                  <option value={place.id} key={place.id}>
                    {place.name}
                    {place.region ? ` · ${place.region}` : ''} ·{' '}
                    {place.country_code}
                  </option>
                ))}
              </select>
            </label>
            <label className="editor-form__wide">
              Written notes <small>optional</small>
              <textarea name="body" rows={6} maxLength={50000} />
            </label>
            <div className="inline-actions editor-form__wide">
              <button className="primary-button" type="submit">
                Add section
              </button>
              <Link href="/admin/places">Manage curated places</Link>
            </div>
          </form>
        </details>
      </section>

      <section
        className="intake-picker"
        aria-labelledby="available-photos-heading"
      >
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Metadata review</p>
            <h2 id="available-photos-heading">Available intake photos</h2>
          </div>
          <p>
            Grouped by city suggestion and capture order. You choose the story
            section; metadata never publishes by itself.
          </p>
        </div>

        {editor.availablePhotos.length === 0 ? (
          <div className="empty-state empty-state--action">
            <p>No unattached processed photos are waiting.</p>
            <Link className="secondary-button button-link" href="/admin/media">
              Open photo intake
            </Link>
          </div>
        ) : (
          <div className="intake-group-list">
            {photoGroups.map((group) => (
              <section className="intake-group" key={group.label}>
                <header>
                  <div>
                    <p className="eyebrow">Suggested grouping</p>
                    <h3>{group.label}</h3>
                  </div>
                  {group.photos[0]?.suggestedCity ? (
                    <Link href={suggestedPlaceHref(group.photos[0])}>
                      Confirm as curated place
                    </Link>
                  ) : (
                    <Link href="/admin/media">Review location</Link>
                  )}
                </header>
                <div className="intake-photo-grid">
                  {group.photos.map((photo) => (
                    <article className="intake-photo-card" key={photo.id}>
                      <Image
                        src={`/api/admin/media/${photo.id}/preview?size=thumbnail`}
                        alt=""
                        width={560}
                        height={560}
                        sizes="(max-width: 720px) 100vw, 260px"
                        unoptimized
                      />
                      <div>
                        <h4>{photo.originalFilename}</h4>
                        <p>{formatCaptured(photo.capturedLocalAt)}</p>
                        <form
                          className="editor-form"
                          action={attachPhotoAction}
                        >
                          <input
                            type="hidden"
                            name="postId"
                            value={editor.post.id}
                          />
                          <input
                            type="hidden"
                            name="ingestId"
                            value={photo.id}
                          />
                          <label>
                            Add to section
                            <select
                              name="sectionId"
                              required
                              defaultValue={editor.sections[0]?.id ?? ''}
                              disabled={editor.sections.length === 0}
                            >
                              {editor.sections.length === 0 ? (
                                <option value="">Create a section first</option>
                              ) : null}
                              {editor.sections.map((section) => (
                                <option value={section.id} key={section.id}>
                                  {section.heading}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Alt text
                            <textarea
                              name="altText"
                              rows={2}
                              maxLength={500}
                              placeholder="Describe the photograph"
                            />
                          </label>
                          <label>
                            Caption <small>optional</small>
                            <textarea name="caption" rows={2} maxLength={500} />
                          </label>
                          <button
                            className="secondary-button"
                            type="submit"
                            disabled={editor.sections.length === 0}
                          >
                            Attach photo
                          </button>
                        </form>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
