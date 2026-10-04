'use server';

import { redirect } from 'next/navigation';

import { readConfirmation } from '@/lib/auth/confirmation';
import { consumeRequestLimit } from '@/lib/operations/rate-limit';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function confirmSignIn(formData: FormData) {
  const confirmation = readConfirmation(
    formData.get('token_hash'),
    formData.get('type'),
  );
  if (!confirmation) redirect('/login?error=invalid-link');
  if (!(await consumeRequestLimit('login-global', 'all'))) {
    redirect('/login?error=link-limited');
  }

  // Consume the one-use token only after a deliberate, CSRF-protected POST.
  // Email scanners can safely fetch/preview the GET page without signing in.
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.verifyOtp(confirmation);
  if (error || !data.user) redirect('/login?error=expired-link');

  const admin = createAdminSupabaseClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('access_status')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile || profile.access_status !== 'active') {
    await supabase.auth.signOut();
    redirect('/login?reason=access');
  }

  await admin
    .from('invitations')
    .update({ accepted_at: new Date().toISOString(), status: 'accepted' })
    .eq('auth_user_id', data.user.id)
    .eq('status', 'pending');
  redirect('/');
}
