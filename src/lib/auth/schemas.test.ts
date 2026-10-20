import { describe, expect, it } from 'vitest';

import {
  emailAddressSchema,
  invitationIdSchema,
  passwordSignInSchema,
  setPasswordSchema,
} from './schemas';

describe('identity input schemas', () => {
  it('normalizes invited email addresses', () => {
    expect(emailAddressSchema.parse('  Friend@Example.COM ')).toBe(
      'friend@example.com',
    );
  });

  it('rejects malformed addresses and invitation IDs', () => {
    expect(emailAddressSchema.safeParse('not-an-email').success).toBe(false);
    expect(invitationIdSchema.safeParse('not-a-uuid').success).toBe(false);
  });
  it('requires matching passwords of at least 6 characters without trimming', () => {
    expect(
      setPasswordSchema.parse({ password: 'aB7!z9', confirmation: 'aB7!z9' })
        .password,
    ).toBe('aB7!z9');
    const password = '  a long pass phrase  ';
    expect(
      setPasswordSchema.parse({ password, confirmation: password }).password,
    ).toBe(password);
    expect(
      setPasswordSchema.safeParse({ password: 'short', confirmation: 'short' })
        .success,
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({
        password,
        confirmation: 'different password',
      }).success,
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({
        password: 'x'.repeat(129),
        confirmation: 'x'.repeat(129),
      }).success,
    ).toBe(false);
  });
  it('preserves existing credentials when signing in and rejects empty passwords', () => {
    expect(
      passwordSignInSchema.parse({
        email: 'FRIEND@example.com',
        password: ' old password ',
      }),
    ).toEqual({ email: 'friend@example.com', password: ' old password ' });
    expect(
      passwordSignInSchema.safeParse({
        email: 'friend@example.com',
        password: '',
      }).success,
    ).toBe(false);
  });
});
