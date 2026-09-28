import 'server-only';

import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Tables } from '@/lib/supabase/database.types';

export type ActiveProfile = Tables<'profiles'> & { access_status: 'active' };

export const getCurrentProfile = cache(
  async (): Promise<ActiveProfile | null> => {
    const supabase = await createServerSupabaseClient();
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (claimsError || typeof userId !== 'string') {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select(
        'id, email, display_name, role, access_status, created_at, updated_at',
      )
      .eq('id', userId)
      .eq('access_status', 'active')
      .maybeSingle();

    if (profileError || !profile || profile.access_status !== 'active') {
      return null;
    }

    return profile as ActiveProfile;
  },
);

export async function requireUser() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect('/login?reason=access');
  }

  return profile;
}

export async function requireAdmin() {
  const profile = await requireUser();

  if (profile.role !== 'admin') {
    notFound();
  }

  return profile;
}
