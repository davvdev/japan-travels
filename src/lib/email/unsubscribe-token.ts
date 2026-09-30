import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const tokenPayloadSchema = z.object({
  deliveryId: z.uuid(),
  userId: z.uuid(),
  version: z.literal(1),
});

export type UnsubscribeTokenPayload = z.infer<typeof tokenPayloadSchema>;

function isLocalSupabase() {
  try {
    const hostname = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
      .hostname;
    return hostname === '127.0.0.1' || hostname === 'localhost';
  } catch {
    return false;
  }
}

function getSigningSecret() {
  const configured = process.env.UNSUBSCRIBE_SIGNING_SECRET?.trim();

  if (configured) {
    if (configured.length < 32) {
      throw new Error(
        'UNSUBSCRIBE_SIGNING_SECRET must be at least 32 characters.',
      );
    }

    return configured;
  }

  if (isLocalSupabase() && process.env.SUPABASE_SECRET_KEY) {
    return process.env.SUPABASE_SECRET_KEY;
  }

  throw new Error(
    'Missing required environment variable: UNSUBSCRIBE_SIGNING_SECRET',
  );
}

function signature(encodedPayload: string) {
  return createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createUnsubscribeToken(
  payload: Omit<UnsubscribeTokenPayload, 'version'>,
) {
  const encodedPayload = Buffer.from(
    JSON.stringify({ ...payload, version: 1 }),
  ).toString('base64url');

  return `${encodedPayload}.${signature(encodedPayload)}`;
}

export function readUnsubscribeToken(
  token: string,
): UnsubscribeTokenPayload | null {
  const [encodedPayload, suppliedSignature, extra] = token.split('.');

  if (!encodedPayload || !suppliedSignature || extra) {
    return null;
  }

  const expectedSignature = signature(encodedPayload);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);

  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return null;
  }

  try {
    return tokenPayloadSchema.parse(
      JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')),
    );
  } catch {
    return null;
  }
}
