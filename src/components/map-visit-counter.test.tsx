import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeLatestStory } from '@/lib/content/visitor-types';
import { MapVisitCounter } from './map-visit-counter';
import { VisitorReadingProvider } from './visitor-reading';
import { VisitorStory } from './visitor-story';

const latest: HomeLatestStory = {
  id: 'new-story',
  title: 'A day in Kyoto',
  slug: 'a-day-in-kyoto',
  summary: '',
  firstPublishedAt: '2026-10-01T12:00:00Z',
  tripStart: null,
  tripEnd: null,
  places: [],
};
const showLatest = vi.fn();
function Counter({
  story = latest,
  locations = true,
  ready = true,
}: {
  story?: HomeLatestStory | null;
  locations?: boolean;
  ready?: boolean;
}) {
  return (
    <MapVisitCounter
      count={15}
      locale="en"
      latestStory={story}
      hasLocations={locations}
      ready={ready}
      onShowLatest={showLatest}
    />
  );
}
function App({
  viewer = 'reader',
  story = latest,
}: {
  viewer?: string;
  story?: HomeLatestStory;
}) {
  return (
    <VisitorReadingProvider viewerId={viewer}>
      <Counter story={story} />
    </VisitorReadingProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  showLatest.mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('visited counter latest-story hint', () => {
  it('clears on activation, stays clickable and survives remounting for this reader', () => {
    render(<App />);
    const counter = screen.getByRole('button');
    expect(counter).toHaveAttribute('data-unread', 'true');
    expect(counter).toHaveTextContent('New stop · View');
    fireEvent.click(counter);
    expect(showLatest).toHaveBeenCalledOnce();
    expect(counter).toHaveAttribute('data-unread', 'false');
    expect(counter).not.toHaveTextContent('New stop');
    fireEvent.click(counter);
    expect(showLatest).toHaveBeenCalledTimes(2);
    cleanup();
    render(<App />);
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'false');
  });

  it('keeps accounts separate and highlights a newly published story', () => {
    const { rerender } = render(<App viewer="reader-a" />);
    fireEvent.click(screen.getByRole('button'));
    rerender(<App viewer="reader-b" />);
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'true');
    rerender(<App viewer="reader-a" />);
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'false');
    rerender(<App viewer="reader-a" story={{ ...latest, id: 'next-story' }} />);
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'true');
  });

  it('also clears when the actual story is opened through the journal', () => {
    render(
      <VisitorReadingProvider viewerId="reader">
        <Counter />
        <VisitorStory story={{ post: latest, sections: [] }} />
      </VisitorReadingProvider>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'false');
    expect(showLatest).not.toHaveBeenCalled();
  });

  it('updates when the story is read in another tab', () => {
    render(<App />);
    act(() => {
      const key = 'life-in-japan:seen-stories:reader';
      localStorage.setItem(key, JSON.stringify([latest.id]));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    });
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'false');
  });

  it('handles malformed and blocked browser storage without breaking the shortcut', () => {
    localStorage.setItem(
      'life-in-japan:seen-stories:blocked-reader',
      '{broken',
    );
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    render(<App viewer="blocked-reader" />);
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'true');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'false');
    expect(showLatest).toHaveBeenCalledOnce();
  });

  it('links directly to a story without map locations and waits for located maps to initialize', () => {
    const { rerender } = render(
      <VisitorReadingProvider viewerId="reader">
        <Counter locations={false} />
      </VisitorReadingProvider>,
    );
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/journal/a-day-in-kyoto',
    );
    rerender(
      <VisitorReadingProvider viewerId="reader">
        <Counter ready={false} />
      </VisitorReadingProvider>,
    );
    expect(screen.getByRole('button')).toBeDisabled();
    fireEvent.click(screen.getByRole('button'));
    expect(showLatest).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toHaveAttribute('data-unread', 'true');
    rerender(<Counter story={null} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('15')).toBeInTheDocument();
  });
});
