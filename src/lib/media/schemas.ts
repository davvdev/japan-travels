import { z } from 'zod';

export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;

export const supportedPhotoTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
} as const;

export const createMediaUploadSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.enum(
    Object.keys(supportedPhotoTypes) as [
      keyof typeof supportedPhotoTypes,
      ...(keyof typeof supportedPhotoTypes)[],
    ],
  ),
  size: z.number().int().positive().max(MAX_PHOTO_BYTES),
});

export const ingestIdSchema = z.string().uuid();

export const manualCitySchema = z.object({
  ingestId: ingestIdSchema,
  city: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
});

export function normalizePhotoMimeType(filename: string, reportedType: string) {
  if (reportedType in supportedPhotoTypes) {
    return reportedType as keyof typeof supportedPhotoTypes;
  }

  const extension = filename.split('.').pop()?.toLowerCase();
  const inferred = Object.entries(supportedPhotoTypes).find(
    ([, candidateExtension]) => candidateExtension === extension,
  );

  return inferred?.[0] as keyof typeof supportedPhotoTypes | undefined;
}
