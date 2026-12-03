import { expandUpcE, gtinCheckDigit, isValidGtin, normalizeBarcode } from '../gtin';

describe('GTIN (§7.8)', () => {
  it('dígito verificador: pesos 3 e 1 a partir da direita', () => {
    // Margarina Qualy: 789300039420|9
    expect(gtinCheckDigit('789300039420')).toBe(9);
    // EAN-8 clássico: 9638507|4
    expect(gtinCheckDigit('9638507')).toBe(4);
    expect(isValidGtin('7893000394209')).toBe(true);
    expect(isValidGtin('7893000394208')).toBe(false);
    expect(isValidGtin('96385074')).toBe(true);
    expect(isValidGtin('12345678901')).toBe(false); // 11 dígitos
    expect(isValidGtin('78930003942a9')).toBe(false);
  });

  it('UPC-E → UPC-A pelas quatro regras do último dígito', () => {
    expect(expandUpcE('04252614')).toBe('042100005264'); // 0–2
    expect(expandUpcE('01234531')).toBe('012300000451'); // 3
    expect(expandUpcE('01234543')).toBe('012340000053'); // 4
    expect(expandUpcE('01234572')).toBe('012345000072'); // 5–9
    expect(expandUpcE('04252615')).toBeNull(); // verificador errado
    expect(expandUpcE('24252614')).toBeNull(); // sistema 2 não existe no UPC-E
  });

  it('normaliza para a chave do Open Food Facts (EAN-13 ou EAN-8)', () => {
    expect(normalizeBarcode('7893000394209')).toBe('7893000394209');
    expect(normalizeBarcode(' 789-3000 394209 ')).toBe('7893000394209');
    // UPC-A: o OFF guarda com 13 dígitos
    expect(normalizeBarcode('042100005264', 'upc_a')).toBe('0042100005264');
    // GTIN-14 de caixa com 0 na frente
    expect(normalizeBarcode('07893000394209')).toBe('7893000394209');
    expect(normalizeBarcode('17893000394206')).toBeNull();
    // 8 dígitos: EAN-8 válido fica; UPC-E é expandido (pelo tipo da câmera ou pelo verificador)
    expect(normalizeBarcode('96385074')).toBe('96385074');
    expect(normalizeBarcode('96385074', 'ean8')).toBe('96385074');
    expect(normalizeBarcode('04252614', 'upc_e')).toBe('0042100005264');
    expect(normalizeBarcode('04252614')).toBe('0042100005264');
    expect(normalizeBarcode('04252614', 'ean8')).toBeNull();
  });

  it('descarta leituras que não são código de produto', () => {
    expect(normalizeBarcode('7893000394208')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
    expect(normalizeBarcode('https://exemplo.com')).toBeNull();
    expect(normalizeBarcode('123456789')).toBeNull();
    expect(normalizeBarcode('04210000526')).toBeNull();
  });
});
