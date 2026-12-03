/**
 * Códigos de barras de produto (GTIN): EAN-13, EAN-8, UPC-A e UPC-E (§7.8).
 *
 * O Open Food Facts guarda o UPC-A com 13 dígitos (um 0 na frente) e o EAN-8 com 8. O UPC-E é a
 * forma comprimida do UPC-A e é expandido antes da busca. O dígito verificador descarta leituras
 * erradas da câmera.
 */

/** Dígito verificador GTIN: pesos 3 e 1 alternados a partir da direita (sem o verificador). */
export function gtinCheckDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  return gtinCheckDigit(code.slice(0, -1)) === Number(code[code.length - 1]);
}

/**
 * UPC-E (8 dígitos: sistema 0/1, 6 dígitos, verificador) → UPC-A (12 dígitos), pela regra do
 * último dígito dos seis. `null` se não for um UPC-E possível.
 */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const system = code[0] as string;
  const d = code.slice(1, 7);
  const check = code[7] as string;
  const last = Number(d[5]);
  let body: string;
  if (last <= 2) body = `${d[0]}${d[1]}${last}0000${d[2]}${d[3]}${d[4]}`;
  else if (last === 3) body = `${d[0]}${d[1]}${d[2]}00000${d[3]}${d[4]}`;
  else if (last === 4) body = `${d[0]}${d[1]}${d[2]}${d[3]}00000${d[4]}`;
  else body = `${d[0]}${d[1]}${d[2]}${d[3]}${d[4]}0000${last}`;
  const upcA = `${system}${body}${check}`;
  return isValidGtin(upcA) ? upcA : null;
}

/**
 * Código lido (ou digitado) → chave usada no cache e no Open Food Facts, ou `null` se não for um
 * código de produto válido. `type` é o tipo informado pela câmera ('upc_e', 'ean8'…), se houver.
 */
export function normalizeBarcode(data: string, type?: string): string | null {
  const digits = data.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const kind = type?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (digits.length === 8) {
    // EAN-8 e UPC-E têm 8 dígitos: o tipo da câmera decide; sem ele, vale o verificador.
    if (kind === 'upce' || (kind !== 'ean8' && !isValidGtin(digits))) {
      const upcA = expandUpcE(digits);
      return upcA ? `0${upcA}` : null;
    }
    return isValidGtin(digits) ? digits : null;
  }
  if (digits.length === 12) return isValidGtin(digits) ? `0${digits}` : null;
  if (digits.length === 13) return isValidGtin(digits) ? digits : null;
  // GTIN-14 com 0 na frente (caixas): o produto é o EAN-13.
  if (digits.length === 14 && digits.startsWith('0')) {
    return isValidGtin(digits) ? digits.slice(1) : null;
  }
  return null;
}
