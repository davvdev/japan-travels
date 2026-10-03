'use server';

import { redirect } from 'next/navigation';

import {
  emailAddressSchema,
  passwordSignInSchema,
  setPasswordSchema,
} from '@/lib/auth/schemas';
import { requireUser } from '@/lib/auth/dal';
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

export async function signInWithPassword(formData: FormData) {
  const parsed = passwordSignInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  // The same error for invalid credentials, missing invites and revoked access.
  if (!parsed.success) redirect('/login?error=credentials');
  if (
    !(await consumeRequestLimit('login-global', 'all')) ||
    !(await consumeRequestLimit('login', parsed.data.email))
  ) {
    redirect('/login?error=credentials');
  }
  const auth = createStatelessAuthClient();
  const { data, error } = await auth.auth.signInWithPassword(parsed.data);
  if (error || !data.session) redirect('/login?error=credentials');
  const admin = createAdminSupabaseClient();
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('id', data.user.id)
    .eq('access_status', 'active')
    .maybeSingle();
  if (profileError || !profile) {
    await auth.auth.signOut();
    redirect('/login?error=credentials');
  }
  // Only install browser cookies after checking the current invitation access.
  const server = await createServerSupabaseClient();
  const { error: sessionError } = await server.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  if (sessionError) redirect('/login?error=credentials');
  redirect('/');
}

export async function setAccountPassword(formData: FormData) {
  const profile = await requireUser();
  const parsed = setPasswordSchema.safeParse({
    password: formData.get('password'),
    confirmation: formData.get('confirmation'),
  });
  if (!parsed.success) redirect('/settings?result=password-invalid');
  if (!(await consumeRequestLimit('password', profile.id))) {
    redirect('/settings?result=password-limited');
  }
  const server = await createServerSupabaseClient();
  const { data, error: userError } = await server.auth.getUser();
  if (userError || data.user?.id !== profile.id) redirect('/login');
  // Password setup/change needs a recent sign-in, including a fresh email link.
  const signedInAt = Date.parse(data.user.last_sign_in_at ?? '');
  if (
    !Number.isFinite(signedInAt) ||
    Date.now() - signedInAt > 24 * 60 * 60 * 1000
  ) {
    redirect('/settings?result=password-reauth');
  }
  const { error } = await server.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) redirect('/settings?result=password-failed');
  redirect('/settings?result=password-saved');
}
