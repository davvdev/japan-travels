import { describe, expect, it } from 'vitest';
import { readConfirmation } from './confirmation';

describe('email confirmation input', () => {
  it('accepts Supabase SHA-224 token hashes as well as SHA-256', () => {
    expect(readConfirmation('b'.repeat(56), 'invite')).toEqual({
      token_hash: 'b'.repeat(56),
      type: 'invite',
    });
  });
  it.each(['email', 'invite', 'magiclink'])(
    'accepts the existing %s templates',
    (type) => {
      expect(readConfirmation('a'.repeat(64), type)).toEqual({
        token_hash: 'a'.repeat(64),
        type,
      });
    },
  );
  it.each(['recovery', 'signup', 'email_change', '', null, ['invite']])(
    'rejects other token types: %s',
    (type) => {
      expect(readConfirmation('a'.repeat(64), type)).toBeNull();
    },
  );
  it.each([
    null,
    '',
    'x'.repeat(64),
    'a'.repeat(63),
    'a'.repeat(65),
    ['a'.repeat(64)],
  ])('rejects malformed token hashes: %s', (token) => {
    expect(readConfirmation(token, 'invite')).toBeNull();
  });
});
