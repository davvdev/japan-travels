import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HomeContent } from '@/components/home-content';
import { VisitorFooter, VisitorHeader } from '@/components/visitor-chrome';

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
      screen.getByRole('img', {
        name: 'A schematic map of the Japanese archipelago',
      }),
    ).toBeInTheDocument();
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
