/** UUID v4 pela Web Crypto (existe no Node ≥ 19 e no runtime do EAS Hosting). */
export function serverUuid(): string {
  return globalThis.crypto.randomUUID();
}
