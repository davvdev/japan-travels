import { NextResponse } from 'next/server';
import { authorizeOperationsRequest } from '@/lib/operations/automation-auth';
import { logOperationalEvent } from '@/lib/operations/log';
import { runDailyOperations } from '@/lib/operations/maintenance';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!authorizeOperationsRequest(request)) {
    return NextResponse.json(
      { status: 'unauthorized' },
      { status: 401, headers },
    );
  }
  try {
    const result = await runDailyOperations();
    return NextResponse.json(result, {
      status: result.status === 'ok' ? 200 : 503,
      headers,
    });
  } catch {
    logOperationalEvent('daily_operations_failed', { scope: 'health' });
    return NextResponse.json(
      { status: 'unavailable' },
      { status: 503, headers },
    );
  }
}
