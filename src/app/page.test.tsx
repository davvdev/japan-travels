import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HomePage from './page';

describe('HomePage', () => {
  it('introduces the private travel journal and its core navigation concepts', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', {
        name: 'Stories from the road, kept close.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Private journal')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'A map of visited cities' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Days in their natural order' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'A small vote among friends' }),
    ).toBeInTheDocument();
  });
});
