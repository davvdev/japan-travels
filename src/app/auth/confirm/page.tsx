import { redirect } from 'next/navigation';

import { confirmSignIn } from './actions';
import { readConfirmation } from '@/lib/auth/confirmation';

type ConfirmPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ConfirmPage({ searchParams }: ConfirmPageProps) {
  const parameters = await searchParams;
  const confirmation = readConfirmation(parameters.token_hash, parameters.type);
  if (!confirmation) redirect('/login?error=invalid-link');

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="confirm-heading">
        <p className="eyebrow">Life in Japan / Private access</p>
        <h1 id="confirm-heading">
          {confirmation.type === 'invite' ? "You're invited." : 'Welcome back.'}
        </h1>
        <p className="auth-card__lede">
          Continue to use your one-time link and sign in.
        </p>
        <form className="auth-form" action={confirmSignIn}>
          <input
            type="hidden"
            name="token_hash"
            value={confirmation.token_hash}
          />
          <input type="hidden" name="type" value={confirmation.type} />
          <button className="primary-button" type="submit">
            Continue to Life in Japan
          </button>
        </form>
      </section>
    </main>
  );
}
