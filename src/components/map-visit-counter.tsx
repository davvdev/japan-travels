'use client';

import Link from 'next/link';
import type { HomeLatestStory } from '@/lib/content/visitor-types';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';
import { useHasSeenStory, useMarkStorySeen } from './visitor-reading';

export function MapVisitCounter({
  count,
  locale,
  latestStory,
  hasLocations,
  ready,
  onShowLatest,
}: {
  count: number;
  locale: VisitorLocale;
  latestStory: HomeLatestStory | null;
  hasLocations: boolean;
  ready: boolean;
  onShowLatest: () => void;
}) {
  const seen = useHasSeenStory(latestStory?.id);
  const markSeen = useMarkStorySeen();
  const unread = Boolean(latestStory && !seen);
  const visited = translate(
    locale,
    count === 1 ? 'visitedOne' : 'visitedMany',
    { count: '{count}' },
  ).split('{count}');
  const content = (
    <>
      {visited[0] ? (
        <span className="map-counter__full">{visited[0]}</span>
      ) : null}
      <strong>{count}</strong>
      <span className="map-counter__copy">
        <span className="map-counter__full">{visited[1]}</span>
        <span className="map-counter__compact">
          {translate(
            locale,
            count === 1 ? 'visitedOneShort' : 'visitedManyShort',
          )}
        </span>
        {unread ? (
          <span className="map-counter__hint">
            <span className="map-counter__full">
              {translate(
                locale,
                hasLocations ? 'newLocationHint' : 'newStoryHint',
              )}
            </span>
            <span className="map-counter__compact">
              {translate(
                locale,
                hasLocations ? 'newLocationShort' : 'newStoryShort',
              )}
            </span>
          </span>
        ) : null}
      </span>
      {unread ? <span className="map-counter__new" aria-hidden="true" /> : null}
    </>
  );
  const className = `travel-map__counter${unread ? ' travel-map__counter--unread' : ''}`;
  if (!latestStory) return <div className={className}>{content}</div>;
  const action = translate(
    locale,
    hasLocations ? 'showLatestLocations' : 'readTitle',
    { title: latestStory.title },
  );
  const label = `${translate(locale, count === 1 ? 'visitedOne' : 'visitedMany', { count })}. ${unread ? `${translate(locale, 'newStoryAvailable')} ` : ''}${action}`;
  if (!hasLocations)
    return (
      <Link
        className={className}
        data-unread={unread}
        href={`/journal/${encodeURIComponent(latestStory.slug)}`}
        title={action}
        aria-label={label}
        onClick={() => markSeen(latestStory.id)}
      >
        {content}
      </Link>
    );
  return (
    <button
      className={className}
      data-unread={unread}
      type="button"
      title={action}
      aria-label={label}
      disabled={!ready}
      onClick={() => {
        onShowLatest();
        markSeen(latestStory.id);
      }}
    >
      {content}
    </button>
  );
}
