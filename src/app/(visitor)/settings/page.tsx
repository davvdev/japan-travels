import { requireUser } from '@/lib/auth/dal';
import { getSubscription } from '@/lib/email/subscriptions';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

import { updateSubscriptionAction } from './actions';

type SettingsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const profile = await requireUser();
  const locale = await getVisitorLocale();
  const messages: Record<string, string> = {
    failed: translate(locale, 'failedPreference'),
    invalid: translate(locale, 'invalidPreference'),
    subscribed: translate(locale, 'subscribed'),
    unsubscribed: translate(locale, 'unsubscribed'),
  };
  const [subscription, parameters] = await Promise.all([
    getSubscription(profile.id),
    searchParams,
  ]);
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <section className="settings-page settings-panel">
      <header className="settings-page__intro">
        <p className="eyebrow">{translate(locale, 'notifications')}</p>
        <h1>{translate(locale, 'emailTitle')}</h1>
        <p>{translate(locale, 'emailDescription')}</p>
      </header>

      {result ? (
        <p
          className={`notice ${result === 'subscribed' || result === 'unsubscribed' ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {messages[result] ?? messages.failed}
        </p>
      ) : null}

      <div className="settings-panel__preference">
        <div>
          <h2>
            {translate(locale, subscription.enabled ? 'emailOn' : 'emailOff')}
          </h2>
          <p>
            {subscription.enabled
              ? translate(locale, 'emailUpdates', { email: profile.email })
              : translate(locale, 'emailOptional')}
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
            {translate(
              locale,
              subscription.enabled ? 'emailDisable' : 'emailEnable',
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
