import 'server-only';

import { NextResponse } from 'next/server';

import { getCurrentProfile, type ActiveProfile } from '@/lib/auth/dal';

type AdminRouteResult =
  | { profile: ActiveProfile; response?: never }
  | { profile?: never; response: NextResponse };

type UserRouteResult =
  | { profile: ActiveProfile; response?: never }
  | { profile?: never; response: NextResponse };

export async function requireUserForRoute(): Promise<UserRouteResult> {
  const profile = await getCurrentProfile();

  if (!profile) {
    return {
      response: NextResponse.json(
        { error: 'Authentication is required.' },
        { status: 401 },
      ),
    };
  }

  return { profile };
}

export async function requireAdminForRoute(): Promise<AdminRouteResult> {
  const auth = await requireUserForRoute();

  if (auth.response) return auth;

  if (auth.profile.role !== 'admin') {
    return {
      response: NextResponse.json(
        { error: 'This resource was not found.' },
        { status: 404 },
      ),
    };
  }

  return { profile: auth.profile };
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get('origin');

  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function rejectCrossOriginRequest(request: Request) {
  if (isSameOriginRequest(request)) {
    return null;
  }

  return NextResponse.json(
    { error: 'Cross-origin requests are not accepted.' },
    { status: 403 },
  );
}
