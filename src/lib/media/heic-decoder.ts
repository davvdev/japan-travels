import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const MAX_INPUT_PIXELS = 80_000_000;

export type RawRgbaImage = {
  data: Buffer;
  width: number;
  height: number;
};

export async function decodeHeic(input: Buffer): Promise<RawRgbaImage> {
  const libheif =
    require('libheif-js/wasm-bundle') as typeof import('libheif-js/wasm-bundle');
  const decoder = new libheif.HeifDecoder();
  const [image] = decoder.decode(new Uint8Array(input));

  if (!image) {
    throw new Error('The HEIC file did not contain a decodable primary image.');
  }

  const width = image.get_width();
  const height = image.get_height();

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width * height > MAX_INPUT_PIXELS
  ) {
    throw new Error('The HEIC image dimensions exceed the processing limit.');
  }

  const target = {
    data: new Uint8ClampedArray(width * height * 4),
    width,
    height,
  };
  const decoded = await new Promise<typeof target>((resolve, reject) => {
    image.display(target, (result) => {
      if (!result) {
        reject(
          new Error('The HEIC pixel decoder could not render this image.'),
        );
        return;
      }

      resolve(target);
    });
  });

  return {
    data: Buffer.from(
      decoded.data.buffer,
      decoded.data.byteOffset,
      decoded.data.byteLength,
    ),
    width: decoded.width,
    height: decoded.height,
  };
}
