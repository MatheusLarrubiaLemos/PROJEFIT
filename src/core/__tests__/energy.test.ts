import {
  ACTIVITY_PAL,
  EER_14_TO_18,
  EER_ADULT,
  eer2023,
  eerEquation,
  maintenanceKcal,
  MIFFLIN_ACTIVITY_FACTORS,
  mifflinBmr,
  mifflinMaintenance,
} from '../energy';
import type { ActivityLevel, Sex } from '../types';

const LEVELS: ActivityLevel[] = ['inactive', 'low_active', 'active', 'very_active'];

describe('equação de EER pela idade', () => {
  it('18 anos usa a faixa 14–18 (+20 kcal); 19+ usa a de adultos', () => {
    expect(eerEquation('female', 18, 'low_active')).toEqual({
      coefficients: EER_14_TO_18.female.low_active,
      depositionKcal: 20,
      teen: true,
    });
    expect(eerEquation('male', 19, 'active')).toEqual({
      coefficients: EER_ADULT.male.active,
      depositionKcal: 0,
      teen: false,
    });
    expect(() => eerEquation('male', 13, 'active')).toThrow(RangeError);
  });
});

describe('EER 2023', () => {
  it('as 16 equações seguem a + b·idade + c·altura + d·peso (+20 na faixa 14–18)', () => {
    const body = { ageYears: 40, heightCm: 170, weightKg: 75 };
    for (const sex of ['male', 'female'] as Sex[]) {
      for (const activity of LEVELS) {
        const k = EER_ADULT[sex][activity];
        expect(eer2023({ sex, activity, ...body })).toBeCloseTo(
          k.a + k.b * 40 + k.c * 170 + k.d * 75,
          9,
        );
        const t = EER_14_TO_18[sex][activity];
        expect(eer2023({ sex, activity, ageYears: 18, heightCm: 170, weightKg: 75 })).toBeCloseTo(
          t.a + t.b * 18 + t.c * 170 + t.d * 75 + 20,
          9,
        );
      }
    }
  });

  it('coeficientes conferidos com a tabela da §5.2 (amostra)', () => {
    expect(EER_ADULT.male.active).toEqual({ a: 1004.82, b: -10.83, c: 6.52, d: 15.91 });
    expect(EER_ADULT.female.very_active).toEqual({ a: 511.83, b: -7.01, c: 9.07, d: 12.56 });
    expect(EER_14_TO_18.male.very_active).toEqual({ a: -671.75, b: 3.68, c: 15.38, d: 23.25 });
    expect(EER_14_TO_18.female.inactive).toEqual({ a: 55.59, b: -22.25, c: 8.43, d: 17.07 });
  });

  it('19 anos já usa a equação de adultos', () => {
    const k = EER_ADULT.male.inactive;
    expect(
      eer2023({ sex: 'male', activity: 'inactive', ageYears: 19, heightCm: 175, weightKg: 70 }),
    ).toBeCloseTo(k.a + k.b * 19 + k.c * 175 + k.d * 70, 9);
  });

  it('menores de 14 e entradas inválidas', () => {
    expect(() =>
      eer2023({ sex: 'male', activity: 'active', ageYears: 13, heightCm: 160, weightKg: 50 }),
    ).toThrow('não suportada');
    expect(() =>
      eer2023({ sex: 'male', activity: 'active', ageYears: 30, heightCm: 0, weightKg: 50 }),
    ).toThrow(RangeError);
  });

  it('faixas de PAL de adultos (§5.2)', () => {
    expect(ACTIVITY_PAL).toEqual({
      inactive: { palMin: 1.0, palMax: 1.53 },
      low_active: { palMin: 1.53, palMax: 1.68 },
      active: { palMin: 1.68, palMax: 1.85 },
      very_active: { palMin: 1.85, palMax: 2.5 },
    });
  });
});

describe('Mifflin-St Jeor', () => {
  it('TMB por sexo e fatores 1,2 / 1,375 / 1,55 / 1,725', () => {
    expect(mifflinBmr({ sex: 'male', ageYears: 30, heightCm: 180, weightKg: 90 })).toBe(1880);
    expect(mifflinBmr({ sex: 'female', ageYears: 45, heightCm: 165, weightKg: 78 })).toBe(1425.25);
    expect(MIFFLIN_ACTIVITY_FACTORS).toEqual({
      inactive: 1.2,
      low_active: 1.375,
      active: 1.55,
      very_active: 1.725,
    });
    expect(
      mifflinMaintenance({
        sex: 'male',
        ageYears: 30,
        heightCm: 180,
        weightKg: 90,
        activity: 'very_active',
      }),
    ).toBeCloseTo(1880 * 1.725, 9);
  });
});

describe('gasto de manutenção', () => {
  const body = { sex: 'male' as const, ageYears: 30, heightCm: 180, weightKg: 90 };

  it('EER por padrão, Mifflin quando escolhido', () => {
    expect(maintenanceKcal({ ...body, activity: 'low_active', method: 'eer2023' })).toEqual({
      kcal: expect.closeTo(3095.17, 2),
      source: 'eer2023',
    });
    expect(maintenanceKcal({ ...body, activity: 'low_active', method: 'mifflin' })).toEqual({
      kcal: expect.closeTo(2585, 9),
      source: 'mifflin',
    });
  });

  it('a calibração aceita (§5.7) substitui a fórmula', () => {
    expect(
      maintenanceKcal({ ...body, activity: 'low_active', method: 'eer2023', overrideKcal: 2800 }),
    ).toEqual({ kcal: 2800, source: 'override' });
    expect(() =>
      maintenanceKcal({ ...body, activity: 'low_active', method: 'eer2023', overrideKcal: -5 }),
    ).toThrow(RangeError);
  });
});
