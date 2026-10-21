'use client';

import { useVisitorLocale } from './visitor-locale';
import Image from 'next/image';

import { youtubeEmbedUrl } from '@/lib/content/youtube';
import type { VisitorMedia } from '@/lib/content/visitor-types';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function StoryMedia({
  media,
  locale: initialLocale = 'en',
}: {
  media: VisitorMedia[];
  locale?: VisitorLocale;
}) {
  const locale = useVisitorLocale(initialLocale);
  if (media.length === 0) return null;

  return (
    <div className="story-preview__media">
      {media.map((item) => (
        <figure
          className={`story-preview__figure story-preview__figure--${item.kind}`}
          key={item.id}
        >
          {item.photo ? (
            <Image
              src={`/api/media/${item.photo.mediaId}?size=display`}
              alt={item.altText}
              width={item.photo.width}
              height={item.photo.height}
              sizes="(max-width: 900px) 100vw, 980px"
              unoptimized
            />
          ) : item.video ? (
            <iframe
              src={youtubeEmbedUrl(item.video)}
              title={item.altText || translate(locale, 'video')}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : null}
          {item.caption ? <figcaption>{item.caption}</figcaption> : null}
        </figure>
      ))}
    </div>
  );
}
