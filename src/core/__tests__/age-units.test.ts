import { localIsoDate, todayIso } from '../dates';
import {
  addDays,
  ageOnDate,
  daysBetween,
  formatIsoDate,
  isValidIsoDate,
  parseIsoDate,
  stepDate,
} from '../age';
import {
  assertNonNegative,
  assertPositive,
  ceilTo,
  cmToM,
  KCAL_PER_GRAM,
  roundKcalTarget,
  roundTo,
} from '../units';

describe('age', () => {
  it('lê datas válidas e rejeita formatos e datas inexistentes', () => {
    expect(parseIsoDate('2026-12-02')).toEqual({ year: 2026, month: 12, day: 2 });
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('02/12/2026')).toBe(false);
    expect(() => parseIsoDate('2026-2-1')).toThrow('Data inválida');
    expect(() => parseIsoDate('2026-04-31')).toThrow('Data inexistente');
  });

  it('formata, soma dias e conta dias entre datas (atravessando mês, ano e bissexto)', () => {
    expect(formatIsoDate({ year: 2026, month: 3, day: 7 })).toBe('2026-03-07');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-01-01', '2026-12-31')).toBe(364);
    expect(daysBetween('2026-01-10', '2026-01-03')).toBe(-7);
  });

  it('stepDate: anda de 7 em 7, mas para em hoje quando o passo cruza (§8.7)', () => {
    const today = '2026-12-03';
    expect(stepDate('2026-11-20', 7, today)).toBe('2026-11-27');
    expect(stepDate('2026-11-30', 7, today)).toBe(today);
    expect(stepDate(today, 7, today)).toBe('2026-12-10');
    expect(stepDate(today, -7, today)).toBe('2026-11-26');
    expect(stepDate('2026-12-08', -7, today)).toBe(today);
    expect(stepDate('2026-12-02', 1, today)).toBe(today);
    expect(stepDate('2026-12-04', -1, today)).toBe(today);
  });

  it('idade em anos completos', () => {
    expect(ageOnDate('1996-12-02', '2026-12-02')).toBe(30);
    expect(ageOnDate('1996-12-03', '2026-12-02')).toBe(29);
    expect(ageOnDate('1996-11-30', '2026-12-02')).toBe(30);
    expect(ageOnDate('1997-01-15', '2026-12-02')).toBe(29);
  });

  it('nascido em 29/02 completa ano em 01/03 nos anos não bissextos', () => {
    expect(ageOnDate('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageOnDate('2008-02-29', '2026-03-01')).toBe(18);
    expect(ageOnDate('2008-02-29', '2028-02-29')).toBe(20);
  });

  it('nascimento depois da data é erro', () => {
    expect(() => ageOnDate('2027-01-01', '2026-12-02')).toThrow('depois da data');
  });
});

describe('units', () => {
  it('roundTo arredonda meio para longe do zero, sem erro de ponto flutuante', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(63.75, 1)).toBe(63.8);
    expect(roundTo(2.8333, 2)).toBe(2.83);
    expect(roundTo(-9.35, 1)).toBe(-9.4);
    expect(roundTo(27.7777, 0)).toBe(28);
    expect(roundTo(5)).toBe(5);
    expect(roundTo(1e-7, 2)).toBe(0);
    expect(roundTo(-0.0000001, 1)).toBe(0);
    expect(Object.is(roundTo(-0.04, 1), 0)).toBe(true); // sem "-0"
    expect(roundTo(5e-7, 6)).toBe(0.000001);
    expect(roundTo(Number.NaN, 1)).toBeNaN();
    expect(roundTo(Infinity, 1)).toBe(Infinity);
  });

  it('ceilTo tolera ruído de ponto flutuante', () => {
    expect(ceilTo(59.94, 1)).toBe(60);
    expect(ceilTo(74.00000000001, 1)).toBe(74);
    expect(ceilTo(53.465, 1)).toBe(53.5);
    expect(ceilTo(1.2)).toBe(2);
  });

  it('meta de kcal em dezenas: Math.round(x / 10) * 10', () => {
    expect(roundKcalTarget(2545.17)).toBe(2550);
    expect(roundKcalTarget(2035)).toBe(2040);
    expect(roundKcalTarget(1576.63)).toBe(1580);
    expect(roundKcalTarget(1900.31)).toBe(1900);
    expect(roundKcalTarget(1204.99)).toBe(1200);
  });

  it('conversões, constantes e validações', () => {
    expect(cmToM(180)).toBe(1.8);
    expect(KCAL_PER_GRAM).toEqual({ protein: 4, carbs: 4, fat: 9, alcohol: 7 });
    expect(() => assertPositive(0, 'peso')).toThrow('peso deve ser um número positivo');
    expect(() => assertPositive(Number.NaN, 'altura')).toThrow(RangeError);
    expect(() => assertPositive(1, 'x')).not.toThrow();
    expect(() => assertNonNegative(-1, 'quantidade')).toThrow('quantidade deve ser um número ≥ 0');
    expect(() => assertNonNegative(0, 'quantidade')).not.toThrow();
  });
});

describe('datas locais', () => {
  it('data do aparelho em AAAA-MM-DD', () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(todayIso(new Date(2026, 11, 2, 8, 0))).toBe('2026-12-02');
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
