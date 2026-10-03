import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HomeContent } from '@/components/home-content';
import { VisitorFooter, VisitorHeader } from '@/components/visitor-chrome';
import type { VisitorPoll } from '@/lib/polls/types';

afterEach(cleanup);
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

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
        name: 'Travel map',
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
    expect(screen.getByRole('link', { name: 'Nara' })).toHaveAttribute(
      'href',
      '/places/nara',
    );
    expect(
      screen.queryByRole('link', { name: 'Kyoto' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Explore Nara →' }),
    ).not.toBeInTheDocument();
    expect(container.querySelector('.hero .home-polls')).toBeInTheDocument();
    expect(screen.getByText('Vote to see the results.')).toBeInTheDocument();
    rerender(
      <HomeContent
        polls={[{ ...poll, state: 'closed', storedState: 'closed' }]}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'Where next?' }),
    ).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio'))
      expect(radio).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Cast my vote' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Vote to see the results.'),
    ).not.toBeInTheDocument();
    rerender(<HomeContent />);
    expect(container.querySelector('.home-polls')).not.toBeInTheDocument();
  });
  it('uses a text-only title, retains the footer, and never renders a story panel on home', () => {
    render(
      <div className="site-shell">
        <VisitorHeader role="visitor" signOutAction={async () => undefined} />
        <HomeContent latestStory={story} places={[nara]} />
        <VisitorFooter email="friend@example.com" />
      </div>,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(document.querySelector('.brand-mark')).not.toBeInTheDocument();
    expect(screen.queryByText('Private travel record')).not.toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'David Abroad home' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.getByRole('region', {
        name: 'Travel map',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Field Log')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Polls' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Most recent field record.' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Places' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search published places' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Language' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('friend@example.com · Private by invitation'),
    ).toBeInTheDocument();
  });
  it('renders French and Japanese map controls without translating authored content', () => {
    const { container, rerender } = render(
      <HomeContent places={[nara]} locale="fr-CA" />,
    );
    expect(
      screen.getByRole('region', { name: 'Carte de voyage' }),
    ).toBeInTheDocument();
    expect(container.querySelector('.travel-map__counter')).toHaveTextContent(
      '1 lieu visité',
    );
    expect(
      container.querySelector('.travel-map__counter strong'),
    ).toHaveTextContent('1');
    rerender(<HomeContent places={[nara]} locale="ja" />);
    expect(
      screen.getByRole('region', { name: '旅の地図' }),
    ).toBeInTheDocument();
    expect(container.querySelector('.travel-map__counter')).toHaveTextContent(
      '訪れた場所：1か所',
    );
  });
});
