import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminNavigation } from './admin-navigation';
import { AdminEntryLink } from './admin-entry-link';
import {
  adminReturnStorageKey,
  visitorReturnPath,
} from '@/lib/navigation/admin-return';

const navigation = vi.hoisted(() => ({
  pathname: '/admin/posts',
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push }),
}));

beforeEach(() => {
  sessionStorage.clear();
  navigation.push.mockClear();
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
      [
        'Stories',
        'Photo intake',
        'Destination polls',
        'Invitations',
        'Publication email',
      ],
    );
    expect(screen.getByRole('link', { name: 'Stories' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Photo intake' })).toHaveAttribute(
      'href',
      '/admin/media',
    );
    expect(screen.queryByText('Admin home')).not.toBeInTheDocument();
  });

  it.each(['/', '/journal', '/journal/nara?view=photos#nara', '/settings'])(
    'returns to the visitor route %s after navigating within admin',
    (destination) => {
      window.history.replaceState({}, '', destination);
      const entry = render(<AdminEntryLink />);
      // Prevent the real anchor default; only the remembered route is under test.
      screen
        .getByRole('link', { name: 'Admin' })
        .addEventListener('click', (event) => {
          event.preventDefault();
        });
      fireEvent.click(screen.getByRole('link', { name: 'Admin' }));
      entry.unmount();
      navigation.pathname = '/admin/invitations';
      render(<AdminNavigation />);
      fireEvent.click(screen.getByRole('button', { name: 'Back to site' }));
      expect(navigation.push).toHaveBeenCalledWith(destination);
    },
  );

  it('defaults to the map when admin is opened directly', () => {
    render(<AdminNavigation />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to site' }));
    expect(navigation.push).toHaveBeenCalledWith('/');
  });

  it('still works if browser storage is unavailable', () => {
    const blockedStorage = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage blocked');
      });
    render(<AdminNavigation />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to site' }));
    expect(navigation.push).toHaveBeenCalledWith('/');
    blockedStorage.mockRestore();
  });

  it.each([
    'https://example.com',
    '//example.com',
    'javascript:alert(1)',
    '/admin/posts',
    '/login',
    '/\\example.com',
    '/journal/../admin',
  ])('rejects unsafe or non-visitor return destinations: %s', (destination) => {
    expect(visitorReturnPath(destination)).toBe('/');
    sessionStorage.setItem(adminReturnStorageKey, destination);
    render(<AdminNavigation />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to site' }));
    expect(navigation.push).toHaveBeenCalledWith('/');
  });
});
