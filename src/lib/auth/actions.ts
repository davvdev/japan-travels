'use server';

import { redirect } from 'next/navigation';

import { emailAddressSchema } from '@/lib/auth/schemas';
import { consumeRequestLimit } from '@/lib/operations/rate-limit';
import { logOperationalEvent } from '@/lib/operations/log';
import {
  createAdminSupabaseClient,
  createStatelessAuthClient,
} from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function requestSignInLink(formData: FormData) {
  const emailResult = emailAddressSchema.safeParse(formData.get('email'));

  if (!emailResult.success) {
    redirect('/login?error=invalid-email');
  }

  const permitted =
    (await consumeRequestLimit('login-global', 'all')) &&
    (await consumeRequestLimit('login', emailResult.data));
  // Identical response for invited, unknown, and throttled addresses.
  if (!permitted) redirect('/login?sent=1');

  const admin = createAdminSupabaseClient();
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('email', emailResult.data)
    .eq('access_status', 'active')
    .maybeSingle();
  if (profileError)
    logOperationalEvent('sign_in_lookup_failed', {
      scope: 'auth',
      code: profileError.code,
    });

  if (profile) {
    const auth = createStatelessAuthClient();
    const { error } = await auth.auth.signInWithOtp({
      email: emailResult.data,
      options: { shouldCreateUser: false },
    });
    if (error)
      logOperationalEvent('sign_in_delivery_failed', {
        scope: 'auth',
        code: error.code,
      });
  }

  // Always return the same result so the form cannot reveal who was invited.
  redirect('/login?sent=1');
}

export async function signOut() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect('/login?signed-out=1');
}
