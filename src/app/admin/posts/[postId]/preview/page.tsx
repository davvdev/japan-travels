import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import { getPostPreviewDTO } from '@/lib/content/admin-dal';
import { contentIdSchema } from '@/lib/content/schemas';
import { youtubeEmbedUrl } from '@/lib/content/youtube';

type PostPreviewPageProps = {
  params: Promise<{ postId: string }>;
};

function tripDate(start: string | null, end: string | null) {
  if (!start || !end) return null;

  const formatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  const startLabel = formatter.format(new Date(`${start}T00:00:00Z`));

  if (start === end) return startLabel;

  return `${startLabel} – ${formatter.format(new Date(`${end}T00:00:00Z`))}`;
}

export default async function PostPreviewPage({
  params,
}: PostPreviewPageProps) {
  await requireAdmin();
  const parsedId = contentIdSchema.safeParse((await params).postId);

  if (!parsedId.success) {
    notFound();
  }

  const story = await getPostPreviewDTO(parsedId.data);

  if (!story) {
    notFound();
  }

  const dateLabel = tripDate(story.post.trip_start, story.post.trip_end);

  return (
    <main className="story-preview-shell">
      <aside className="preview-toolbar">
        <div>
          <strong>Administrator preview</strong>
          <span className={`status-tag status-tag--${story.post.state}`}>
            {story.post.state}
          </span>
        </div>
        <div>
          <Link href={`/admin/posts/${story.post.id}`}>Back to editor</Link>
          <Link href="/admin/posts">All stories</Link>
        </div>
      </aside>

      <article className="story-preview">
        <header className="story-preview__hero">
          <p className="eyebrow">Travel journal</p>
          <h1>{story.post.title}</h1>
          {dateLabel ? (
            <p className="story-preview__date">{dateLabel}</p>
          ) : null}
          {story.post.summary ? (
            <p className="story-preview__summary">{story.post.summary}</p>
          ) : null}
        </header>

        {story.sections.length === 0 ? (
          <p className="empty-state">This draft does not have a section yet.</p>
        ) : (
          <div className="story-preview__sections">
            {story.sections.map((section, index) => (
              <section
                className="story-preview__section"
                id={section.anchor}
                key={section.id}
              >
                <header>
                  <p className="eyebrow">
                    {String(index + 1).padStart(2, '0')}
                  </p>
                  <h2>{section.heading}</h2>
                  {section.place ? (
                    <p className="place-label">
                      {section.place.name}
                      {section.place.region
                        ? ` · ${section.place.region}`
                        : ''}{' '}
                      · {section.place.country_code}
                    </p>
                  ) : null}
                </header>

                {section.body ? (
                  <p className="story-preview__body">{section.body}</p>
                ) : null}

                {section.media.length > 0 ? (
                  <div className="story-preview__media">
                    {section.media.map((item) => (
                      <figure
                        className={`story-preview__figure story-preview__figure--${item.kind}`}
                        key={item.id}
                      >
                        {item.photo ? (
                          <Image
                            src={`/api/admin/media/${item.photo.ingestId}/preview?size=display`}
                            alt={item.alt_text}
                            width={item.photo.width}
                            height={item.photo.height}
                            sizes="(max-width: 900px) 100vw, 980px"
                            unoptimized
                          />
                        ) : item.video ? (
                          <iframe
                            src={youtubeEmbedUrl(item.video)}
                            title={item.alt_text || 'YouTube video'}
                            loading="lazy"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        ) : null}
                        {item.caption ? (
                          <figcaption>{item.caption}</figcaption>
                        ) : null}
                      </figure>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}
          </div>
        )}
      </article>
    </main>
  );
}
