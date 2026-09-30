import { NextResponse } from 'next/server';

import { unsubscribeWithToken } from '@/lib/email/subscriptions';

export async function POST(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') ?? '';
  const unsubscribed = token ? await unsubscribeWithToken(token) : false;

  if (url.searchParams.get('return') !== '1') {
    return Response.json(
      { unsubscribed },
      { status: unsubscribed ? 200 : 400 },
    );
  }

  const destination = new URL('/unsubscribe', url.origin);
  destination.searchParams.set('status', unsubscribed ? 'done' : 'invalid');

  return NextResponse.redirect(destination, 303);
}
