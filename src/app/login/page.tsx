import { redirect } from 'next/navigation';

import { requestSignInLink, signInWithPassword } from '@/lib/auth/actions';
import { getCurrentProfile } from '@/lib/auth/dal';

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const errorMessages: Record<string, string> = {
  'expired-link': 'That link has expired or has already been used.',
  'invalid-email': 'Enter a valid email address.',
  'invalid-link': 'That sign-in link is not valid.',
  credentials:
    'Could not sign in. Check your details, use an email link, or try again later.',
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const profile = await getCurrentProfile();

  if (profile) {
    redirect('/');
  }

  const parameters = await searchParams;
  const error = typeof parameters.error === 'string' ? parameters.error : null;
  const sent = parameters.sent === '1';
  const accessDenied = parameters.reason === 'access';
  const signedOut = parameters['signed-out'] === '1';

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="login-heading">
        <div className="auth-card__mark" aria-hidden="true">
          <strong>D</strong>
          <span>どこ</span>
        </div>
        <p className="eyebrow">David Abroad / Private access</p>
        <h1 id="login-heading">Welcome back.</h1>
        <p className="auth-card__lede">
          Enter the address that received your personal invitation. We will send
          a one-time sign-in link, or use your password if you have set one.
        </p>

        {sent ? (
          <p className="notice notice--success" role="status">
            If that address has access, its sign-in link is waiting in the email
            inbox.
          </p>
        ) : null}
        {accessDenied ? (
          <p className="notice notice--error" role="alert">
            This account does not currently have access. Ask the site owner for
            a new invitation.
          </p>
        ) : null}
        {signedOut ? (
          <p className="notice notice--success" role="status">
            You have been signed out.
          </p>
        ) : null}
        {error ? (
          <p className="notice notice--error" role="alert">
            {errorMessages[error] ?? 'We could not use that sign-in link.'}
          </p>
        ) : null}

        <form className="auth-form" action={requestSignInLink}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
          <button className="primary-button" type="submit">
            Email me a sign-in link
          </button>
        </form>

        <details className="password-login" open={error === 'credentials'}>
          <summary>Sign in with a password</summary>
          <form className="auth-form" action={signInWithPassword}>
            <label htmlFor="password-email">Account email</label>
            <input
              id="password-email"
              name="email"
              type="email"
              autoComplete="username"
              required
            />
            <label htmlFor="password-login">Password</label>
            <input
              id="password-login"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
            <button className="primary-button" type="submit">
              Sign in
            </button>
          </form>
          <p className="auth-card__footnote">
            Forgot your password? Use the email link above, then set a new
            password in Settings.
          </p>
        </details>

        <p className="auth-card__footnote">
          There is no public registration. Each visitor is invited personally by
          the journal owner.
        </p>
      </section>
    </main>
  );
}
