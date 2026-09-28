import type { EmailOtpType } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';

import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const acceptedTypes = new Set<EmailOtpType>(['email', 'invite', 'magiclink']);

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get('token_hash');
  const rawType = request.nextUrl.searchParams.get('type');

  if (!tokenHash || !rawType || !acceptedTypes.has(rawType as EmailOtpType)) {
    redirect('/login?error=invalid-link');
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: rawType as EmailOtpType,
  });

  if (error || !data.user) {
    redirect('/login?error=expired-link');
  }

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
    .update({
      accepted_at: new Date().toISOString(),
      status: 'accepted',
    })
    .eq('auth_user_id', data.user.id)
    .eq('status', 'pending');

  redirect('/');
}
