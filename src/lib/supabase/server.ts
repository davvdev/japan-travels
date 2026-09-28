import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { getSupabasePublicConfig } from './config';
import type { Database } from './database.types';

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const config = getSupabasePublicConfig();

  return createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot write cookies. The request proxy performs
          // refreshes before rendering and writes the resulting cookies.
        }
      },
    },
  });
}
