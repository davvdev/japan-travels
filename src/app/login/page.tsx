import { redirect } from 'next/navigation';

import { requestSignInLink } from '@/lib/auth/actions';
import { getCurrentProfile } from '@/lib/auth/dal';

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const errorMessages: Record<string, string> = {
  'expired-link': 'That link has expired or has already been used.',
  'invalid-email': 'Enter a valid email address.',
  'invalid-link': 'That sign-in link is not valid.',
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
        <span
          className="display-kanji auth-card__kanji"
          lang="ja"
          aria-hidden="true"
        >
          入口
        </span>
        <div className="auth-card__mark" aria-hidden="true">
          <strong>D</strong>
          <span>どこ</span>
        </div>
        <p className="eyebrow">Davidoko / Private access</p>
        <h1 id="login-heading">Welcome back.</h1>
        <p className="auth-card__lede">
          Enter the address that received your personal invitation. We will send
          a one-time sign-in link—no password needed.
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

        <p className="auth-card__footnote">
          There is no public registration. Each visitor is invited personally by
          the journal owner.
        </p>
      </section>
    </main>
  );
}
