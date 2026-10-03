import 'server-only';

import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';

import { logOperationalEvent } from '@/lib/operations/log';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

const policies = {
  login: { max: 5, seconds: 900 },
  'login-global': { max: 100, seconds: 900 },
  password: { max: 5, seconds: 900 },
  invitation: { max: 30, seconds: 3600 },
  upload: { max: 120, seconds: 3600 },
  processing: { max: 120, seconds: 3600 },
} as const;

export async function consumeRequestLimit(
  scope: keyof typeof policies,
  subject: string,
) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return false;
  const policy = policies[scope];
  const keyHash = createHmac('sha256', key)
    .update(`${scope}:${subject}`)
    .digest('hex');
  const { data, error } = await createAdminSupabaseClient().rpc(
    'consume_request_limit',
    {
      p_key_hash: keyHash,
      p_max_requests: policy.max,
      p_window_seconds: policy.seconds,
    },
  );
  if (error)
    logOperationalEvent('rate_limit_unavailable', { code: error.code });
  return !error && data === true;
}

export function rateLimitedResponse() {
  return NextResponse.json(
    { error: 'Too many requests. Please wait before trying again.' },
    {
      status: 429,
      headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' },
    },
  );
}
