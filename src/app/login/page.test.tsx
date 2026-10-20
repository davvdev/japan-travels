import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/dal', () => ({
  getCurrentProfile: vi.fn(async () => null),
}));
vi.mock('@/lib/auth/actions', () => ({
  requestSignInLink: vi.fn(),
  signInWithPassword: vi.fn(),
}));

import LoginPage from './page';

afterEach(cleanup);

describe('login page', () => {
  it('omits the old logo, input hints, and public-registration message', async () => {
    const { container } = render(
      await LoginPage({ searchParams: Promise.resolve({}) }),
    );

    expect(container.querySelector('.auth-card__mark')).toBeNull();
    expect(container.querySelector('[placeholder]')).toBeNull();
    expect(screen.queryByText(/there is no public registration/i)).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'LIFE IN JAPAN' }),
    ).toBeVisible();
    expect(screen.getByLabelText('Email address')).toBeRequired();
    expect(screen.getByLabelText('Account email')).toBeRequired();
    expect(screen.getByLabelText('Password')).toBeRequired();
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
  });

  it('retains sign-in errors and opens the password form after failed credentials', async () => {
    const { container } = render(
      await LoginPage({
        searchParams: Promise.resolve({ error: 'credentials' }),
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not sign in.');
    expect(container.querySelector('.password-login')).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });
});
