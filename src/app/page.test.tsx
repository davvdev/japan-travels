import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HomeContent } from '@/components/home-content';

describe('HomePage', () => {
  it('introduces the private travel journal and its core navigation concepts', () => {
    render(
      <HomeContent
        email="friend@example.com"
        role="visitor"
        signOutAction={async () => undefined}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Stories from the road, kept close.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Private journal')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Abroad in Japan with David home' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.getByRole('heading', { name: 'A map of visited cities' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Days in their natural order' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'A small vote among friends' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Signed in as friend@example.com'),
    ).toBeInTheDocument();
  });
});
