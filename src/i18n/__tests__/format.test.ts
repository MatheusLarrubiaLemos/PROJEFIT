import {
  brDateToIso,
  formatGrams,
  formatInputNumber,
  formatKcal,
  formatDayLabel,
  formatKg,
  formatLongDate,
  formatNumber,
  formatNumberTrim,
  formatPct,
  formatShortDate,
  isoToBrDate,
  maskBrDate,
  parseDecimal,
} from '../format';

describe('formatação pt-BR', () => {
  it('vírgula decimal, ponto de milhar e arredondamento do motor', () => {
    expect(formatNumber(2550)).toBe('2.550');
    expect(formatNumber(27.7778, 1)).toBe('27,8');
    expect(formatNumber(0.4639, 2)).toBe('0,46');
    expect(formatNumberTrim(0.9, 2)).toBe('0,9');
    expect(formatNumberTrim(1.254, 2)).toBe('1,25');
    expect(formatNumberTrim(3400, 0)).toBe('3.400');
    expect(formatNumberTrim(8, 1)).toBe('8');
    expect(formatNumber(63.75, 1)).toBe('63,8');
    expect(formatNumber(2.8333, 2)).toBe('2,83');
    expect(formatKg(59.94)).toBe('59,9 kg');
    expect(formatKcal(3095.17)).toBe('3.095 kcal');
    expect(formatGrams(159.375)).toBe('159 g');
    expect(formatPct(24.24, 0)).toBe('24%');
  });

  it('lê números digitados com vírgula ou ponto', () => {
    expect(parseDecimal('1,80')).toBe(1.8);
    expect(parseDecimal(' 90.5 ')).toBe(90.5);
    expect(parseDecimal('72')).toBe(72);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
    expect(parseDecimal('-5')).toBeNull();
    // milhar no formato pt-BR, como nas mensagens ("de 1 a 5.000")
    expect(parseDecimal('1.500')).toBe(1500);
    expect(parseDecimal('5.000')).toBe(5000);
    expect(parseDecimal('1.500,5')).toBe(1500.5);
    expect(parseDecimal('12.345.678')).toBe(12345678);
    expect(parseDecimal('90.50')).toBe(90.5); // 2 casas depois do ponto: decimal
    expect(parseDecimal('1.50,5')).toBeNull();
  });

  it('campo editável: escrita curta que volta ao mesmo número', () => {
    expect(formatInputNumber(175.5)).toBe('175,5');
    expect(formatInputNumber(89.45)).toBe('89,45');
    expect(formatInputNumber(80)).toBe('80');
    expect(formatInputNumber(1250)).toBe('1250');
    for (const value of [175.5, 89.45, 80, 59.9, 0.25, 72.3, 123.456]) {
      expect(parseDecimal(formatInputNumber(value))).toBe(value);
    }
  });

  it('datas DD/MM/AAAA ↔ AAAA-MM-DD e máscara de digitação', () => {
    expect(brDateToIso('01/06/1996')).toBe('1996-06-01');
    expect(brDateToIso('1/6/1996')).toBeNull();
    expect(isoToBrDate('1996-06-01')).toBe('01/06/1996');
    expect(maskBrDate('01061996')).toBe('01/06/1996');
    expect(maskBrDate('0106')).toBe('01/06');
    expect(maskBrDate('01')).toBe('01');
    expect(maskBrDate('01/06/1996123')).toBe('01/06/1996');
  });

  it('rótulo do dia do diário e data por extenso', () => {
    expect(formatDayLabel('2026-12-02', '2026-12-02')).toBe('Hoje');
    expect(formatDayLabel('2026-12-01', '2026-12-02')).toBe('Ontem');
    expect(formatDayLabel('2026-12-03', '2026-12-02')).toBe('Amanhã');
    expect(formatDayLabel('2026-11-29', '2026-12-02')).toBe('dom. 29 de nov.');
    expect(formatDayLabel('2025-12-25', '2026-12-02')).toBe('qui. 25 de dez. de 2025');
    expect(formatLongDate('2026-12-01')).toBe('terça-feira, 1 de dezembro de 2026');
    expect(formatShortDate('2026-11-01')).toBe('1 nov');
    expect(formatShortDate('2026-12-15')).toBe('15 dez');
  });
});
