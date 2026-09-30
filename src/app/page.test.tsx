import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HomeContent } from '@/components/home-content';
import { VisitorFooter, VisitorHeader } from '@/components/visitor-chrome';
import type { VisitorPoll } from '@/lib/polls/types';

afterEach(cleanup);

const nara = {
  id: 'place-1',
  name: 'Nara',
  slug: 'nara',
  countryCode: 'JP',
  region: 'Nara',
  summary: null,
  latitude: 34.6851,
  longitude: 135.8048,
  storyCount: 1,
};

const story = {
  id: 'story-1',
  title: 'A day in Nara',
  slug: 'a-day-in-nara',
  summary: 'Temple paths and a quiet morning.',
  firstPublishedAt: '2026-09-29T12:00:00Z',
  tripStart: '2026-09-20',
  tripEnd: '2026-09-20',
  places: [nara],
};

describe('HomePage', () => {
  it('ends at the interactive map when no story is published, with no latest-story placeholder', () => {
    const { container } = render(<HomeContent latestStory={null} />);
    expect(
      screen.getByRole('region', {
        name: 'Map of Japan: drag to pan, use plus and minus to zoom',
      }),
    ).toBeInTheDocument();
    expect(container.querySelector('#latest')).not.toBeInTheDocument();
    expect(container.querySelector('.latest-record')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No field record published yet.'),
    ).not.toBeInTheDocument();
    expect(container.children).toHaveLength(1);
    expect(container.querySelector('.hero')?.lastElementChild).toHaveClass(
      'travel-map',
    );
  });
  it('shows a compact voting panel above the map only when an active poll is supplied', () => {
    const poll: VisitorPoll = {
      id: 'poll-1',
      question: 'Where next?',
      description: '',
      state: 'open',
      storedState: 'open',
      opensAt: '2026-09-29T12:00:00Z',
      closesAt: null,
      createdAt: '2026-09-29T12:00:00Z',
      selectedOptionId: null,
      resultsVisible: false,
      totalVotes: null,
      options: [
        {
          id: 'option-1',
          label: 'Nara',
          place: nara,
          position: 0,
          voteCount: null,
        },
        {
          id: 'option-2',
          label: 'Kyoto',
          place: null,
          position: 1,
          voteCount: null,
        },
      ],
    };
    const { container, rerender } = render(<HomeContent polls={[poll]} />);
    expect(
      screen.getByRole('heading', { name: 'Where next?' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(
      screen.getByRole('link', { name: 'Explore Nara →' }),
    ).toHaveAttribute('href', '/places/nara');
    expect(container.querySelector('.hero .home-polls')).toBeInTheDocument();
    expect(screen.getByText('Vote to see the results.')).toBeInTheDocument();
    rerender(<HomeContent />);
    expect(container.querySelector('.home-polls')).not.toBeInTheDocument();
  });
  it('introduces Davidoko with map-first navigation and one latest record', () => {
    render(
      <div className="site-shell">
        <VisitorHeader
          places={[nara]}
          role="visitor"
          signOutAction={async () => undefined}
        />
        <HomeContent latestStory={story} places={[nara]} />
        <VisitorFooter email="friend@example.com" />
      </div>,
    );

    expect(
      screen.getByRole('heading', {
        name: 'A record of places and the days between.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Davidoko home' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen.getByRole('region', {
        name: 'Map of Japan: drag to pan, use plus and minus to zoom',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Field Log')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Polls' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Most recent field record.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View stories from Nara' }),
    ).toHaveAttribute('href', '/places/nara');
    expect(
      screen.getByRole('link', { name: 'Read A day in Nara' }),
    ).toHaveAttribute('href', '/journal/a-day-in-nara');
    expect(
      screen.getByText('friend@example.com · Private by invitation'),
    ).toBeInTheDocument();
  });
});
