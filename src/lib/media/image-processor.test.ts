// @vitest-environment node

import exifr from 'exifr';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import {
  assertDerivativeIsMetadataFree,
  extractPhotoMetadata,
  processPhoto,
} from './image-processor';

async function createGpsTaggedJpeg() {
  return sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 230, g: 184, b: 193 },
    },
  })
    .jpeg({ quality: 92 })
    .withExif({
      IFD0: { Make: 'Japan Travels test camera' },
      IFD2: {
        DateTimeOriginal: '2026:04:12 10:30:15',
        OffsetTimeOriginal: '+09:00',
      },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '34/1 41/1 636/100',
        GPSLongitudeRef: 'E',
        GPSLongitude: '135/1 48/1 1728/100',
      },
    })
    .toBuffer();
}

describe('photo processing', () => {
  it('extracts temporary capture and GPS metadata', async () => {
    const source = await createGpsTaggedJpeg();
    const metadata = await extractPhotoMetadata(source);

    expect(metadata).toMatchObject({
      capturedAt: '2026-04-12T01:30:15.000Z',
      capturedLocalAt: '2026-04-12T10:30:15',
      captureTimezone: '+09:00',
    });
    expect(metadata.latitude).toBeCloseTo(34.684, 2);
    expect(metadata.longitude).toBeCloseTo(135.805, 2);
  });

  it('creates bounded WebP derivatives with no EXIF or GPS', async () => {
    const source = await createGpsTaggedJpeg();
    const result = await processPhoto(source);

    expect(result.detectedFormat).toBe('jpeg');
    expect(result.checksumSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.display.info).toMatchObject({
      format: 'webp',
      width: 1200,
      height: 800,
    });
    expect(result.thumbnail.info.format).toBe('webp');
    expect(result.thumbnail.info.width).toBeLessThanOrEqual(560);
    expect(
      await exifr.gps(result.display.buffer).catch(() => undefined),
    ).toBeUndefined();
    await expect(
      assertDerivativeIsMetadataFree(result.display.buffer),
    ).resolves.toBeUndefined();
  });

  it('normalizes PNG, WebP, and AVIF inputs', async () => {
    const source = () =>
      sharp({
        create: {
          width: 320,
          height: 240,
          channels: 4,
          background: { r: 204, g: 222, b: 231, alpha: 0.8 },
        },
      });
    const inputs = [
      { expected: 'png', buffer: await source().png().toBuffer() },
      { expected: 'webp', buffer: await source().webp().toBuffer() },
      { expected: 'avif', buffer: await source().avif().toBuffer() },
    ];

    for (const input of inputs) {
      const result = await processPhoto(input.buffer);

      expect(result.detectedFormat).toBe(input.expected);
      expect(result.display.info).toMatchObject({
        format: 'webp',
        width: 320,
        height: 240,
      });
      await expect(
        assertDerivativeIsMetadataFree(result.display.buffer),
      ).resolves.toBeUndefined();
    }
  });
});
