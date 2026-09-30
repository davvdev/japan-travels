import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy } from '@/lib/operations/security-policy';

import { getSupabasePublicConfig } from './config';
import type { Database } from './database.types';

export async function updateSupabaseSession(request: NextRequest) {
  const config = getSupabasePublicConfig();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === 'development',
    config.url,
    request.nextUrl.origin,
  );
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', policy);
  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    config.url,
    config.publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
          Object.entries(headers).forEach(([name, value]) => {
            response.headers.set(name, value);
          });
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const hasVerifiedIdentity = Boolean(data?.claims?.sub);
  const isPublicRoute =
    request.nextUrl.pathname === '/robots.txt' ||
    request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/auth') ||
    request.nextUrl.pathname.startsWith('/unsubscribe') ||
    request.nextUrl.pathname.startsWith('/api/unsubscribe');

  if (!hasVerifiedIdentity && !isPublicRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    response = NextResponse.redirect(loginUrl);
  }

  response.headers.set('Content-Security-Policy', policy);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return response;
}
