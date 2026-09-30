import { z } from 'zod';

const pollIdSchema = z.string().uuid();

export const pollOptionInputSchema = z.object({
  label: z.string().trim().min(1).max(120),
  placeId: z.union([z.string().uuid(), z.null()]),
});

export const createPollInputSchema = z
  .object({
    question: z.string().trim().min(1).max(240),
    description: z.string().trim().max(2000),
    closesAt: z.union([z.string().datetime({ offset: true }), z.null()]),
    options: z.array(pollOptionInputSchema).min(2).max(8),
  })
  .refine(
    ({ options }) =>
      new Set(options.map(({ label }) => label.toLocaleLowerCase())).size ===
      options.length,
    { message: 'Every option must have a different label.' },
  )
  .refine(
    ({ closesAt }) => closesAt === null || new Date(closesAt) > new Date(),
    { message: 'The closing time must be in the future.' },
  );

export const pollTransitionSchema = z.object({
  pollId: pollIdSchema,
});

export const castPollVoteSchema = z.object({
  pollId: pollIdSchema,
  optionId: pollIdSchema,
});
