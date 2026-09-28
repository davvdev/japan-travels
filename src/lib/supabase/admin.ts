import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { getSupabasePublicConfig } from './config';
import type { Database } from './database.types';

const statelessAuthOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
} as const;

export function createAdminSupabaseClient() {
  const config = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error(
      'Missing required environment variable: SUPABASE_SECRET_KEY',
    );
  }

  return createClient<Database>(config.url, secretKey, statelessAuthOptions);
}

export function createStatelessAuthClient() {
  const config = getSupabasePublicConfig();

  return createClient<Database>(
    config.url,
    config.publishableKey,
    statelessAuthOptions,
  );
}
