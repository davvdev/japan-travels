import { NextResponse } from 'next/server';

import { requireAdminForRoute } from '@/lib/auth/route-guards';
import { logOperationalEvent } from '@/lib/operations/log';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

export async function GET() {
  const auth = await requireAdminForRoute();
  if (auth.response) return auth.response;
  const started = performance.now();
  const { error } = await createAdminSupabaseClient()
    .from('profiles')
    .select('id')
    .eq('id', auth.profile.id)
    .single();
  if (error)
    logOperationalEvent('health_failed', { scope: 'health', code: error.code });
  return NextResponse.json(
    {
      status: error ? 'unavailable' : 'ok',
      database: !error,
      durationMs: Math.round(performance.now() - started),
    },
    {
      status: error ? 503 : 200,
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
