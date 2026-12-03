/**
 * Preparo da foto antes do envio (§7.1): lado maior ≤ 1280 px, JPEG com qualidade 0,7, sem EXIF
 * (a imagem é decodificada e gravada de novo), alvo ≤ 600 KB. Se passar do alvo, grava mais
 * comprimida; acima do limite do servidor, desiste (a foto não é enviada).
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import {
  FALLBACK_QUALITY,
  JPEG_QUALITY,
  MAX_IMAGE_BYTES,
  MAX_SIDE_PX,
  TARGET_BYTES,
} from './image-spec';

export { FALLBACK_QUALITY, JPEG_QUALITY, MAX_IMAGE_BYTES, MAX_SIDE_PX, TARGET_BYTES };

export interface PreparedImage {
  uri: string;
  width: number;
  height: number;
  base64: string;
  bytes: number;
}

export class ImageTooLargeError extends Error {
  constructor() {
    super('Imagem grande demais depois de comprimida.');
    this.name = 'ImageTooLargeError';
  }
}

export function base64Bytes(data: string): number {
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.floor((data.length * 3) / 4) - padding;
}

/** Tamanho final mantendo a proporção (só reduz). */
export function fitWithin(
  width: number,
  height: number,
  maxSide = MAX_SIDE_PX,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide || longest <= 0) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Lê, reduz e grava a foto como JPEG em base64. A leitura já decodifica reduzida (menos memória
 * com fotos de 12+ MP); se ainda passar de 1280 px, reduz de novo — nunca amplia.
 */
export async function prepareImage(
  uri: string,
  manipulator: Pick<typeof ImageManipulator, 'manipulate'> = ImageManipulator,
): Promise<PreparedImage> {
  let image = await manipulator
    .manipulate(uri, { maxWidth: MAX_SIDE_PX, maxHeight: MAX_SIDE_PX })
    .renderAsync();
  const size = fitWithin(image.width, image.height);
  if (size.width !== image.width || size.height !== image.height) {
    image = await manipulator
      .manipulate(image)
      .resize(size.width >= size.height ? { width: size.width } : { height: size.height })
      .renderAsync();
  }
  for (const quality of [JPEG_QUALITY, FALLBACK_QUALITY]) {
    const saved = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: quality,
      base64: true,
    });
    const data = saved.base64 ?? '';
    const bytes = base64Bytes(data);
    if (data && (bytes <= TARGET_BYTES || quality === FALLBACK_QUALITY)) {
      if (bytes > MAX_IMAGE_BYTES) throw new ImageTooLargeError();
      return { uri: saved.uri, width: saved.width, height: saved.height, base64: data, bytes };
    }
  }
  throw new ImageTooLargeError();
}
