import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadingSpinner } from './loading-spinner';
import VisitorLoading from '@/app/(visitor)/loading';
import { VisitorLocaleProvider } from './visitor-locale';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

describe('minimal loading spinner', () => {
  it('only draws a ring, with a hidden accessible loading announcement', () => {
    const { container } = render(<LoadingSpinner label="Loading the map…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the map…');
    expect(container.querySelector('.sr-only')).toHaveTextContent(
      'Loading the map…',
    );
    expect(container.querySelector('.loading-spinner__ring')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(container.querySelector('h1, p, .eyebrow')).not.toBeInTheDocument();
  });
  it('replaces branded route loading and skeletons, using the current visitor language', () => {
    const { container } = render(
      <VisitorLocaleProvider locale="fr-CA">
        <VisitorLoading />
      </VisitorLocaleProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Chargement du journal privé.',
    );
    expect(screen.queryByText(/Life in Japan/)).not.toBeInTheDocument();
    expect(
      container.querySelector('.route-state__line, .route-state__panel'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('.route-loading .loading-spinner'),
    ).toBeInTheDocument();
  });
});
