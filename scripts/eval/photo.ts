/**
 * Preparo da foto no `eval:scan`: o mesmo do app (src/features/scanner/image.ts — lado maior
 * ≤ 1280 px, JPEG 0,7, cai para 0,5 acima de 600 KB, sem EXIF), com o sharp no lugar do
 * manipulador de imagem do Expo.
 */
import sharp from 'sharp';

import {
  FALLBACK_QUALITY,
  JPEG_QUALITY,
  MAX_IMAGE_BYTES,
  MAX_SIDE_PX,
  TARGET_BYTES,
} from '@/features/scanner/image-spec';

export interface PreparedPhoto {
  base64: string;
  bytes: number;
  width: number;
  height: number;
  /** Qualidade JPEG usada (0–1). */
  quality: number;
}

export async function preparePhoto(input: string | Buffer): Promise<PreparedPhoto> {
  const encode = async (quality: number) => {
    const { data, info } = await sharp(input)
      .rotate() // aplica a orientação do EXIF; a saída não leva metadados
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: Math.round(quality * 100) })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, quality };
  };
  let out = await encode(JPEG_QUALITY);
  if (out.data.length > TARGET_BYTES) out = await encode(FALLBACK_QUALITY);
  if (out.data.length > MAX_IMAGE_BYTES) throw new Error('grande demais mesmo comprimida');
  return {
    base64: out.data.toString('base64'),
    bytes: out.data.length,
    width: out.width,
    height: out.height,
    quality: out.quality,
  };
}
