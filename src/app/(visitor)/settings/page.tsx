import { requireUser } from '@/lib/auth/dal';
import { getSubscription } from '@/lib/email/subscriptions';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';
import { setAccountPassword } from '@/lib/auth/actions';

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
    'preferences-saved': translate(locale, 'preferencesSaved'),
    'password-invalid': translate(locale, 'passwordInvalid'),
    'password-limited': translate(locale, 'passwordLimited'),
    'password-reauth': translate(locale, 'passwordReauth'),
    'password-failed': translate(locale, 'passwordFailed'),
    'password-saved': translate(locale, 'passwordSaved'),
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
          className={`notice ${['subscribed', 'unsubscribed', 'password-saved', 'preferences-saved'].includes(result) ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {messages[result] ?? messages.failed}
        </p>
      ) : null}

      <form
        className="settings-panel__preference"
        action={updateSubscriptionAction}
      >
        <fieldset className="notification-preferences">
          <legend>{translate(locale, 'notificationCategories')}</legend>
          <label className="notification-preference">
            <input
              name="stories"
              type="checkbox"
              defaultChecked={subscription.stories_enabled}
            />
            <span>
              <strong>{translate(locale, 'storyNotifications')}</strong>
              <span>{translate(locale, 'storyNotificationsDescription')}</span>
            </span>
          </label>
          <label className="notification-preference">
            <input
              name="polls"
              type="checkbox"
              defaultChecked={subscription.polls_enabled}
            />
            <span>
              <strong>{translate(locale, 'pollNotifications')}</strong>
              <span>{translate(locale, 'pollNotificationsDescription')}</span>
            </span>
          </label>
        </fieldset>
        <p className="notification-preferences__help">
          {profile.role === 'admin'
            ? translate(locale, 'emailAdminUpdates')
            : translate(locale, 'emailUpdates', { email: profile.email })}
        </p>
        <p className="notification-preferences__help">
          {translate(locale, 'emailOptional')}
        </p>
        <button className="primary-button" type="submit">
          {translate(locale, 'savePreferences')}
        </button>
      </form>
      <details
        className="settings-password"
        open={result?.startsWith('password-')}
      >
        <summary>{translate(locale, 'passwordTitle')}</summary>
        <p>{translate(locale, 'passwordDescription')}</p>
        <form className="auth-form" action={setAccountPassword}>
          {profile.role !== 'admin' ? (
            <input
              type="hidden"
              name="username"
              autoComplete="username"
              value={profile.email}
            />
          ) : null}
          <label htmlFor="new-password">
            {translate(locale, 'newPassword')}
          </label>
          <input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
          <label htmlFor="confirm-password">
            {translate(locale, 'confirmPassword')}
          </label>
          <input
            id="confirm-password"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
          <button className="secondary-button" type="submit">
            {translate(locale, 'savePassword')}
          </button>
        </form>
      </details>
    </section>
  );
}
