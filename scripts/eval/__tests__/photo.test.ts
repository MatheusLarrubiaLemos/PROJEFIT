/**
 * @jest-environment node
 */
import sharp from 'sharp';

import { FALLBACK_QUALITY, JPEG_QUALITY, TARGET_BYTES } from '@/features/scanner/image-spec';

import { preparePhoto } from '../photo';

/** Imagem sintética: gradiente suave (comprime como foto) ou ruído (comprime mal). */
function rawImage(width: number, height: number, kind: 'gradient' | 'noise') {
  const data = Buffer.alloc(width * height * 3);
  let seed = 12345;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      if (kind === 'gradient') {
        data[i] = x % 256;
        data[i + 1] = y % 256;
        data[i + 2] = (x + y) % 256;
      } else {
        for (let c = 0; c < 3; c++) {
          seed = (seed * 1103515245 + 12345) & 0x7fffffff;
          data[i + c] = (seed >> 16) & 255;
        }
      }
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } });
}

const decode = (base64: string) => sharp(Buffer.from(base64, 'base64')).metadata();

describe('preparo da foto no eval:scan (mesmas regras do app)', () => {
  it('foto de 12 MP: lado maior 1280 px, JPEG 0,7, sem EXIF', async () => {
    const input = await rawImage(4032, 3024, 'gradient').jpeg({ quality: 95 }).toBuffer();
    const photo = await preparePhoto(input);
    expect(photo).toMatchObject({ width: 1280, height: 960, quality: JPEG_QUALITY });
    expect(photo.bytes).toBe(Buffer.from(photo.base64, 'base64').length);
    const meta = await decode(photo.base64);
    expect(meta).toMatchObject({ format: 'jpeg', width: 1280, height: 960 });
    expect(meta.exif).toBeUndefined();
  });

  it('não amplia foto pequena', async () => {
    const input = await rawImage(800, 600, 'gradient').png().toBuffer();
    expect(await preparePhoto(input)).toMatchObject({ width: 800, height: 600 });
  });

  it('aplica a orientação do EXIF (foto "em pé" gravada deitada)', async () => {
    const input = await rawImage(400, 300, 'gradient')
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const photo = await preparePhoto(input);
    expect(photo).toMatchObject({ width: 300, height: 400 });
    expect((await decode(photo.base64)).orientation).toBeUndefined();
  });

  it('acima de 600 KB grava de novo com qualidade 0,5', async () => {
    // Ruído 1280×960: ~632 KB em 0,7 e ~461 KB em 0,5 (libvips 8.18).
    const input = await rawImage(1280, 960, 'noise').png().toBuffer();
    const photo = await preparePhoto(input);
    expect(photo.quality).toBe(FALLBACK_QUALITY);
    expect(photo.bytes).toBeLessThanOrEqual(TARGET_BYTES);
  });
});
