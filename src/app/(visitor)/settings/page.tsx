import { requireUser } from '@/lib/auth/dal';
import { getSubscription } from '@/lib/email/subscriptions';
import { minimumPasswordLength } from '@/lib/auth/schemas';
import { SettingsContent } from '@/components/settings-content';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireUser();
  const [subscription, parameters] = await Promise.all([
    getSubscription(profile.id),
    searchParams,
  ]);
  return (
    <SettingsContent
      subscription={{
        stories_enabled: subscription.stories_enabled,
        polls_enabled: subscription.polls_enabled,
      }}
      result={typeof parameters.result === 'string' ? parameters.result : null}
      username={profile.role === 'admin' ? null : profile.email}
      minimumPasswordLength={minimumPasswordLength}
    />
  );
}
