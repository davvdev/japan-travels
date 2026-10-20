import { z } from 'zod';

export const minimumPasswordLength = 6;

export const emailAddressSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .transform((email) => email.toLowerCase());

export const invitationIdSchema = z.string().uuid();

// Do not trim passwords: spaces are valid and must survive unchanged.
export const passwordSignInSchema = z.object({
  email: emailAddressSchema,
  password: z.string().min(1).max(128),
});

export const setPasswordSchema = z
  .object({
    password: z.string().min(minimumPasswordLength).max(128),
    confirmation: z.string(),
  })
  .refine(({ password, confirmation }) => password === confirmation);
