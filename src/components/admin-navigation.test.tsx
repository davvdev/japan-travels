import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminNavigation } from './admin-navigation';
const navigation = vi.hoisted(() => ({
  pathname: '/admin/posts',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

beforeEach(() => {
  navigation.pathname = '/admin/posts';
  window.history.replaceState({}, '', '/');
});
afterEach(cleanup);

describe('shared admin navigation', () => {
  it('links every section without a separate admin home', () => {
    navigation.pathname = '/admin/posts/example/preview';
    render(<AdminNavigation />);
    expect(screen.getAllByRole('link')).toHaveLength(5);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      ['Stories', 'Polls', 'Invitations', 'Email', '← Back to site'],
    );
    expect(screen.getByRole('link', { name: 'Stories' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.queryByRole('link', { name: 'Photo intake' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Admin home')).not.toBeInTheDocument();
  });

  it('always links back to the home page from a nested admin route', () => {
    navigation.pathname = '/admin/posts/example/preview';
    render(<AdminNavigation />);
    expect(screen.getByRole('link', { name: 'Back to site' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
