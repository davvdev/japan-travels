import { z } from 'zod';

export const contentSlugSchema = z
  .string()
  .trim()
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const optionalDateSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value))
  .transform((value) => value || null);

export const contentIdSchema = z.string().uuid();
export const directionSchema = z.coerce
  .number()
  .int()
  .pipe(z.union([z.literal(-1), z.literal(1)]));

export const createPostSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(180),
});

export const updatePostSchema = z
  .object({
    postId: contentIdSchema,
    title: z.string().trim().min(1).max(160),
    slug: contentSlugSchema,
    summary: z.string().trim().max(500),
    tripStart: optionalDateSchema,
    tripEnd: optionalDateSchema,
  })
  .refine(
    ({ tripStart, tripEnd }) =>
      (tripStart === null && tripEnd === null) ||
      (tripStart !== null && tripEnd !== null && tripEnd >= tripStart),
    { message: 'Choose a valid start and end date.' },
  );

export const sectionSchema = z.object({
  sectionId: z.union([contentIdSchema, z.literal('')]),
  postId: contentIdSchema,
  heading: z.string().trim().min(1).max(160),
  anchor: contentSlugSchema,
  body: z.string().trim().max(50_000),
});

export const locationSelectionSchema = z.object({
  postId: contentIdSchema,
  sectionId: contentIdSchema,
  providerId: z.string().trim().min(1).max(250),
  source: z.enum(['local_catalog', 'mapbox', 'manual']),
  name: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

const coordinate = (minimum: number, maximum: number) =>
  z.preprocess(
    (value) =>
      typeof value === 'string' ? (value.trim() ? Number(value) : NaN) : value,
    z.number().finite().min(minimum).max(maximum),
  );

export const customLocationSchema = z.object({
  postId: contentIdSchema,
  sectionId: contentIdSchema,
  name: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  latitude: coordinate(-90, 90),
  longitude: coordinate(-180, 180),
});

export const mediaDetailsSchema = z.object({
  mediaId: contentIdSchema,
  caption: z.string().trim().max(500),
  altText: z.string().trim().max(500),
});

export const attachPhotoSchema = z.object({
  postId: contentIdSchema,
  sectionId: contentIdSchema,
  ingestId: contentIdSchema,
  caption: z.string().trim().max(500),
  altText: z.string().trim().max(500),
});

export const addVideoSchema = z.object({
  postId: contentIdSchema,
  sectionId: contentIdSchema,
  youtubeUrl: z.string().trim().min(1).max(500),
  caption: z.string().trim().max(500),
  altText: z.string().trim().max(500),
});
