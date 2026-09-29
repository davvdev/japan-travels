import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HomeContent } from '@/components/home-content';

describe('HomePage', () => {
  it('introduces Davidoko with map-first navigation and one latest record', () => {
    render(
      <HomeContent
        email="friend@example.com"
        role="visitor"
        signOutAction={async () => undefined}
      />,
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
      screen.getByText('friend@example.com · Private by invitation'),
    ).toBeInTheDocument();
  });
});
