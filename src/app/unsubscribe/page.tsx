import Link from 'next/link';

import { readUnsubscribeToken } from '@/lib/email/unsubscribe-token';

type UnsubscribePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UnsubscribePage({
  searchParams,
}: UnsubscribePageProps) {
  const parameters = await searchParams;
  const token = typeof parameters.token === 'string' ? parameters.token : '';
  const status =
    typeof parameters.status === 'string' ? parameters.status : null;
  const validToken = token ? Boolean(readUnsubscribeToken(token)) : false;
  const complete = status === 'done';

  return (
    <main className="auth-shell">
      <section className="auth-card unsubscribe-card">
        <div className="auth-card__mark">
          <strong>LIFE IN JAPAN</strong>
          <span>Travel journal</span>
        </div>
        <p className="eyebrow">Publication email</p>
        <h1>
          {complete ? 'Email updates are off.' : 'Stop story and poll emails?'}
        </h1>
        <p className="auth-card__lede">
          {complete
            ? 'Your invitation and private journal access are still active.'
            : validToken
              ? 'This stops future story and poll notifications. It does not remove your account or journal access.'
              : 'This unsubscribe link is invalid. You can change the same preference after signing in.'}
        </p>

        {!complete && validToken ? (
          <form
            className="auth-form"
            action={`/api/unsubscribe?token=${encodeURIComponent(token)}&return=1`}
            method="post"
          >
            <button className="primary-button" type="submit">
              Turn off email updates
            </button>
          </form>
        ) : null}

        <Link className="auth-card__footnote" href="/login">
          Return to Life in Japan
        </Link>
      </section>
    </main>
  );
}
