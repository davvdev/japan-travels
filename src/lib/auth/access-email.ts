import 'server-only';

import {
  createAdminSupabaseClient,
  createStatelessAuthClient,
} from '@/lib/supabase/admin';
import { getAppUrl } from '@/lib/supabase/config';

// Call only after checking the account's invitation/access status. In
// particular, the public login form must not use this to create accounts.
export async function sendExistingAccountLink(email: string, userId: string) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) return { error };
  if (!data.user || data.user.email?.toLowerCase() !== email.toLowerCase()) {
    return { error: { code: 'account_unavailable' } };
  }

  // With public signups disabled, signInWithOtp rejects an unconfirmed
  // invitee as a signup. Reissue the invite instead; never auto-confirm them.
  if (!data.user.email_confirmed_at) {
    const result = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${getAppUrl()}/auth/confirm`,
    });
    return { error: result.error };
  }

  return createStatelessAuthClient().auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${getAppUrl()}/auth/confirm`,
    },
  });
}

export function accessEmailFailure(code?: string) {
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  ) {
    return 'send-limited';
  }
  if (code === 'email_provider_disabled' || code === 'otp_disabled') {
    return 'send-disabled';
  }
  return 'send-failed';
}
