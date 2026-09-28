import { createHash } from 'node:crypto';

import exifr from 'exifr';
import sharp, { type OutputInfo, type Sharp } from 'sharp';

import { decodeHeic } from '@/lib/media/heic-decoder';

const MAX_INPUT_PIXELS = 80_000_000;
const DISPLAY_MAX_DIMENSION = 2400;
const THUMBNAIL_MAX_DIMENSION = 560;

type ExifResult = Record<string, unknown> | undefined;

export type ExtractedPhotoMetadata = {
  capturedAt: string | null;
  capturedLocalAt: string | null;
  captureTimezone: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type ProcessedDerivative = {
  buffer: Buffer;
  info: OutputInfo;
};

export type ProcessedPhoto = {
  checksumSha256: string;
  detectedFormat: string;
  display: ProcessedDerivative;
  thumbnail: ProcessedDerivative;
  metadata: ExtractedPhotoMetadata;
};

function isHeicBrand(input: Buffer) {
  if (input.length < 12 || input.subarray(4, 8).toString('ascii') !== 'ftyp') {
    return false;
  }

  const declaredBoxSize = input.readUInt32BE(0);
  const inspectedBoxSize = Math.min(
    input.length,
    Math.max(16, Math.min(declaredBoxSize, 256)),
  );
  const brands = input.subarray(8, inspectedBoxSize).toString('ascii');

  return /heic|heix|hevc|hevx|heim|heis/.test(brands);
}

function formatLocalCameraTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');

  return [
    date.getFullYear(),
    '-',
    pad(date.getMonth() + 1),
    '-',
    pad(date.getDate()),
    'T',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes()),
    ':',
    pad(date.getSeconds()),
  ].join('');
}

function extractDate(exif: ExifResult) {
  const candidate =
    exif?.DateTimeOriginal ?? exif?.CreateDate ?? exif?.ModifyDate ?? null;

  return candidate instanceof Date && !Number.isNaN(candidate.valueOf())
    ? candidate
    : null;
}

function extractTimezone(exif: ExifResult) {
  const candidate =
    exif?.OffsetTimeOriginal ?? exif?.OffsetTimeDigitized ?? exif?.OffsetTime;

  return typeof candidate === 'string' && /^[+-]\d{2}:\d{2}$/.test(candidate)
    ? candidate
    : null;
}

export async function extractPhotoMetadata(
  input: Buffer,
): Promise<ExtractedPhotoMetadata> {
  const [exif, gps] = await Promise.all([
    exifr.parse(input).catch(() => undefined) as Promise<ExifResult>,
    exifr.gps(input).catch(() => undefined),
  ]);
  const captureDate = extractDate(exif);
  const capturedLocalAt = captureDate
    ? formatLocalCameraTime(captureDate)
    : null;
  const captureTimezone = extractTimezone(exif);
  const capturedAt =
    capturedLocalAt && captureTimezone
      ? new Date(`${capturedLocalAt}${captureTimezone}`).toISOString()
      : null;
  const latitude = gps && Number.isFinite(gps.latitude) ? gps.latitude : null;
  const longitude =
    gps && Number.isFinite(gps.longitude) ? gps.longitude : null;

  return {
    capturedAt,
    capturedLocalAt,
    captureTimezone,
    latitude,
    longitude,
  };
}

async function createSharpSource(input: Buffer): Promise<{
  detectedFormat: string;
  source: Sharp;
}> {
  if (isHeicBrand(input)) {
    const decoded = await decodeHeic(input);

    return {
      detectedFormat: 'heic',
      source: sharp(decoded.data, {
        raw: {
          width: decoded.width,
          height: decoded.height,
          channels: 4,
        },
        limitInputPixels: MAX_INPUT_PIXELS,
      }),
    };
  }

  const source = sharp(input, {
    failOn: 'warning',
    limitInputPixels: MAX_INPUT_PIXELS,
    sequentialRead: true,
  });
  const metadata = await source.metadata();
  const supportedFormats = new Set(['jpeg', 'png', 'webp', 'heif']);

  if (!metadata.format || !supportedFormats.has(metadata.format)) {
    throw new Error(
      'This file is not a supported JPEG, PNG, WebP, AVIF, or HEIC photo.',
    );
  }

  if (metadata.format === 'heif' && metadata.compression !== 'av1') {
    throw new Error('This HEIF variant needs the dedicated HEIC decoder.');
  }

  return {
    detectedFormat:
      metadata.format === 'heif' && metadata.compression === 'av1'
        ? 'avif'
        : metadata.format,
    source: source.autoOrient(),
  };
}

export async function assertDerivativeIsMetadataFree(buffer: Buffer) {
  const metadata = await sharp(buffer).metadata();
  const gps = await exifr.gps(buffer).catch(() => undefined);

  if (
    metadata.exif ||
    metadata.xmp ||
    metadata.iptc ||
    metadata.tifftagPhotoshop ||
    gps
  ) {
    throw new Error('A generated derivative still contains embedded metadata.');
  }
}

export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  const [source, metadata] = await Promise.all([
    createSharpSource(input),
    extractPhotoMetadata(input),
  ]);
  const [display, thumbnail] = await Promise.all([
    source.source
      .clone()
      .resize({
        width: DISPLAY_MAX_DIMENSION,
        height: DISPLAY_MAX_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 84, effort: 5 })
      .toBuffer({ resolveWithObject: true }),
    source.source
      .clone()
      .resize({
        width: THUMBNAIL_MAX_DIMENSION,
        height: THUMBNAIL_MAX_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 76, effort: 4 })
      .toBuffer({ resolveWithObject: true }),
  ]);

  await Promise.all([
    assertDerivativeIsMetadataFree(display.data),
    assertDerivativeIsMetadataFree(thumbnail.data),
  ]);

  return {
    checksumSha256: createHash('sha256').update(input).digest('hex'),
    detectedFormat: source.detectedFormat,
    display: { buffer: display.data, info: display.info },
    thumbnail: { buffer: thumbnail.data, info: thumbnail.info },
    metadata,
  };
}
