import { z } from 'zod';

export const emailAddressSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .transform((email) => email.toLowerCase());

export const invitationIdSchema = z.string().uuid();
