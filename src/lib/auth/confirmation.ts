import type { EmailOtpType } from '@supabase/supabase-js';

const acceptedTypes = new Set<EmailOtpType>(['email', 'invite', 'magiclink']);

export function readConfirmation(tokenHash: unknown, type: unknown) {
  if (
    typeof tokenHash !== 'string' ||
    !/^(?:[a-fA-F0-9]{56}|[a-fA-F0-9]{64})$/.test(tokenHash) ||
    typeof type !== 'string' ||
    !acceptedTypes.has(type as EmailOtpType)
  )
    return null;
  return { token_hash: tokenHash, type: type as EmailOtpType };
}
