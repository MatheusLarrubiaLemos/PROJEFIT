/**
 * Regras de preparo da foto (§7.1), sem dependência nativa: o app (image.ts) e o `eval:scan`
 * (Node, com sharp) usam os mesmos números.
 */
export const MAX_SIDE_PX = 1280;
/** Qualidade JPEG de 0 a 1 (expo-image-manipulator); no sharp, × 100. */
export const JPEG_QUALITY = 0.7;
export const TARGET_BYTES = 600 * 1024;
/** Segunda tentativa quando a primeira passa do alvo. */
export const FALLBACK_QUALITY = 0.5;
/** Mesmo limite do servidor (src/server/schemas.ts → MAX_IMAGE_BYTES). */
export const MAX_IMAGE_BYTES = 1_200_000;
