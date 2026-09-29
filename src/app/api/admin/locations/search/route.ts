import { NextResponse } from 'next/server';

import { requireAdminForRoute } from '@/lib/auth/route-guards';
import { searchLocations } from '@/lib/geocoding/search-locations.server';

export async function GET(request: Request) {
  const authentication = await requireAdminForRoute();

  if (authentication.response) return authentication.response;

  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';

  if (query.length < 2 || query.length > 100) {
    return NextResponse.json(
      { error: 'Enter between 2 and 100 characters.' },
      { status: 400 },
    );
  }

  const response = NextResponse.json(await searchLocations(query));
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
