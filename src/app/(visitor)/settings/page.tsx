import { requireUser } from '@/lib/auth/dal';
import { getSubscription } from '@/lib/email/subscriptions';

import { updateSubscriptionAction } from './actions';

type SettingsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const messages: Record<string, string> = {
  failed: 'The notification preference could not be saved. Try again.',
  invalid: 'Choose a valid notification preference.',
  subscribed: 'New-story email is now on.',
  unsubscribed:
    'New-story email is now off. Your private journal access is unchanged.',
};

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const profile = await requireUser();
  const [subscription, parameters] = await Promise.all([
    getSubscription(profile.id),
    searchParams,
  ]);
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <section className="settings-page">
      <header className="settings-page__intro">
        <span
          className="display-kanji settings-page__kanji"
          lang="ja"
          aria-hidden="true"
        >
          通知
        </span>
        <p className="eyebrow">Account / notifications</p>
        <h1>Choose when Davidoko writes to you.</h1>
        <p>
          Publication email is optional. Turning it off never changes your
          invitation or access to the private journal.
        </p>
      </header>

      {result ? (
        <p
          className={`notice ${result === 'subscribed' || result === 'unsubscribed' ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {messages[result] ?? messages.failed}
        </p>
      ) : null}

      <div className="settings-card">
        <div>
          <p className="eyebrow">New field records</p>
          <h2>{subscription.enabled ? 'Email is on' : 'Email is off'}</h2>
          <p>
            {subscription.enabled
              ? `The first publication of each story will be sent to ${profile.email}.`
              : 'You can still read every published story after signing in.'}
          </p>
        </div>
        <form action={updateSubscriptionAction}>
          <input
            type="hidden"
            name="preference"
            value={subscription.enabled ? 'unsubscribe' : 'subscribe'}
          />
          <button
            className={
              subscription.enabled ? 'secondary-button' : 'primary-button'
            }
            type="submit"
          >
            {subscription.enabled
              ? 'Turn off publication email'
              : 'Email me new stories'}
          </button>
        </form>
      </div>
    </section>
  );
}
