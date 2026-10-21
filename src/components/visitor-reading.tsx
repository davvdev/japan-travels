'use client';

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

const ViewerContext = createContext<string | null>(null);
const READING_EVENT = 'life-in-japan:story-seen';
const fallback = new Map<string, string[]>();

export function VisitorReadingProvider({
  viewerId,
  children,
}: {
  viewerId: string;
  children: ReactNode;
}) {
  return (
    <ViewerContext.Provider value={viewerId}>{children}</ViewerContext.Provider>
  );
}

function readingKey(viewer: string) {
  return `life-in-japan:seen-stories:${viewer}`;
}

function seenStories(key: string): string[] {
  const temporary = fallback.get(key);
  if (temporary) return temporary;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(stored)
      ? stored
          .filter(
            (id): id is string => typeof id === 'string' && id.length <= 64,
          )
          .slice(-100)
      : [];
  } catch {
    return [];
  }
}

export function useMarkStorySeen() {
  const viewer = useContext(ViewerContext);
  return useCallback(
    (storyId: string) => {
      if (!viewer || !storyId) return;
      const key = readingKey(viewer);
      const previous = seenStories(key);
      if (previous.includes(storyId)) return;
      const next = [...previous, storyId].slice(-100);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        fallback.delete(key);
      } catch {
        // The hint still clears for this visit when browser storage is blocked.
        fallback.set(key, next);
      }
      window.dispatchEvent(new Event(READING_EVENT));
    },
    [viewer],
  );
}

export function useHasSeenStory(storyId: string | undefined) {
  const viewer = useContext(ViewerContext);
  const key = viewer ? readingKey(viewer) : null;
  const subscribe = useCallback(
    (notify: () => void) => {
      const storageChanged = (event: StorageEvent) => {
        if (event.key === key || event.key === null) {
          if (key) fallback.delete(key);
          notify();
        }
      };
      window.addEventListener(READING_EVENT, notify);
      window.addEventListener('storage', storageChanged);
      return () => {
        window.removeEventListener(READING_EVENT, notify);
        window.removeEventListener('storage', storageChanged);
      };
    },
    [key],
  );
  const snapshot = useCallback(
    () => !key || !storyId || seenStories(key).includes(storyId),
    [key, storyId],
  );
  // The server cannot read local preferences. Keep the initial markup quiet;
  // React checks the browser's saved state immediately after hydration.
  return useSyncExternalStore(subscribe, snapshot, () => true);
}
