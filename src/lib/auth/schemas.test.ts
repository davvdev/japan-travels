import { describe, expect, it } from 'vitest';

import { emailAddressSchema, invitationIdSchema } from './schemas';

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
});
