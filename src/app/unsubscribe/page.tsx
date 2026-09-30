import Link from 'next/link';

import { BrandMark } from '@/components/visitor-chrome';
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
        <span
          className="display-kanji auth-card__kanji"
          lang="ja"
          aria-hidden="true"
        >
          通知
        </span>
        <div className="auth-card__mark">
          <BrandMark />
          <strong>DAVIDOKO</strong>
          <span>DAVID / どこ</span>
        </div>
        <p className="eyebrow">Publication email</p>
        <h1>{complete ? 'Email updates are off.' : 'Stop new-story email?'}</h1>
        <p className="auth-card__lede">
          {complete
            ? 'Your invitation and private journal access are still active.'
            : validToken
              ? 'This stops future publication notifications. It does not remove your account or journal access.'
              : 'This unsubscribe link is invalid. You can change the same preference after signing in.'}
        </p>

        {!complete && validToken ? (
          <form
            className="auth-form"
            action={`/api/unsubscribe?token=${encodeURIComponent(token)}&return=1`}
            method="post"
          >
            <button className="primary-button" type="submit">
              Turn off publication email
            </button>
          </form>
        ) : null}

        <Link className="auth-card__footnote" href="/login">
          Return to Davidoko
        </Link>
      </section>
    </main>
  );
}
