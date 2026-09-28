'use server';

import { redirect } from 'next/navigation';

import { emailAddressSchema } from '@/lib/auth/schemas';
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

  const admin = createAdminSupabaseClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('email', emailResult.data)
    .eq('access_status', 'active')
    .maybeSingle();

  if (profile) {
    const auth = createStatelessAuthClient();
    await auth.auth.signInWithOtp({
      email: emailResult.data,
      options: { shouldCreateUser: false },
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
