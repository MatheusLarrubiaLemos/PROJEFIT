/**
 * Vetores de teste obrigatórios — PLANO §5.8. Os números devem ser reproduzidos exatamente.
 */
import { ptBR } from '@/i18n/pt-BR';

import { anvisaFlags } from '../anvisa';
import { bmi, classifyBmi, healthyRangeGap, healthyWeightRange, minTargetWeightKg } from '../bmi';
import { computeDailyTargets, type ProfileInput } from '../daily-targets';
import { driValue } from '../dri';
import { eer2023, mifflinBmr, mifflinMaintenance } from '../energy';
import { macroEnergySplit } from '../nutrients';
import { checkTargetWeight, goalAvailability, isAgeAllowed } from '../safety';
import {
  dailyCalorieTarget,
  fiberTargetG,
  macroTargets,
  MACRO_PRESETS,
  whoLimits,
} from '../targets';
import { roundTo } from '../units';
import { trendSeries } from '../weight-trend';

const ON = '2026-12-02';

/** Perfil com idade exata na data ON. */
function profile(overrides: Partial<ProfileInput> & { age: number }): ProfileInput {
  const { age, ...rest } = overrides;
  return {
    sex: 'male',
    birthDate: `${2026 - age}-06-01`,
    heightCm: 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: null,
    weeklyRateKg: 0.5,
    energyMethod: 'eer2023',
    macroPreset: 'balanced',
    customMacros: null,
    pregnantOrLactating: false,
    maintenanceOverrideKcal: null,
    waterGoalMl: null,
    ...rest,
  };
}

describe('Caso A — H, 30 anos, 180 cm, 90 kg, pouco ativo, perder 0,5 kg/sem', () => {
  const p = profile({ age: 30 });
  const t = computeDailyTargets(p, 90, ON);

  it('IMC 27,7778 → 27,8 Sobrepeso', () => {
    expect(t.bmi.value).toBeCloseTo(27.7778, 4);
    expect(roundTo(t.bmi.value, 1)).toBe(27.8);
    expect(t.bmi.cls.cls).toBe('overweight');
    expect(ptBR.bmiClasses[t.bmi.cls.cls]).toBe('Sobrepeso (pré-obesidade)');
    expect(t.bmi.aboveHealthyWeight).toBe(true);
  });

  it('faixa saudável 59,9–80,7 kg; 9,3 kg acima do limite', () => {
    expect(roundTo(t.bmi.healthyRange.minKg, 1)).toBe(59.9);
    expect(roundTo(t.bmi.healthyRange.maxKg, 1)).toBe(80.7);
    expect(t.bmi.gap.position).toBe('above');
    expect(roundTo(t.bmi.gap.kg, 1)).toBe(9.3);
  });

  it('EER = 3095,17 → meta 2550 kcal (déficit 550)', () => {
    expect(t.maintenance.source).toBe('eer2023');
    expect(t.maintenance.kcal).toBeCloseTo(3095.17, 2);
    expect(t.calories.kcal).toBe(2550);
    expect(t.calories.plannedDeficitKcal).toBeCloseTo(550, 9);
    expect(t.calories.flags).toEqual({
      maintenanceOnly: false,
      rateLimited: false,
      deficitCapped: false,
      floorApplied: false,
    });
  });

  it('macros (Equilibrado): P 159 g · C 287 g · G 85 g', () => {
    expect(t.macros).toMatchObject({ proteinG: 159, carbsG: 287, fatG: 85 });
    expect(t.macros.proteinFloorApplied).toBe(false);
  });

  it('fibra 38 g; saturada < 28,3 g · açúcar livre < 63,8 g · trans < 2,83 g · sódio < 2.000 mg', () => {
    expect(t.fiberG).toBe(38);
    expect(roundTo(t.limits.satFatMaxG, 1)).toBe(28.3);
    expect(roundTo(t.limits.freeSugarsMaxG, 1)).toBe(63.8);
    expect(roundTo(t.limits.transFatMaxG, 2)).toBe(2.83);
    expect(t.limits.sodiumMaxMg).toBe(2000);
  });

  it('Mifflin: TMB 1880,00; ×1,375 = 2585,00 → meta 2040', () => {
    const body = { sex: 'male' as const, ageYears: 30, heightCm: 180, weightKg: 90 };
    expect(mifflinBmr(body)).toBeCloseTo(1880.0, 9);
    expect(mifflinMaintenance({ ...body, activity: 'low_active' })).toBeCloseTo(2585.0, 9);
    const m = computeDailyTargets({ ...p, energyMethod: 'mifflin' }, 90, ON);
    expect(m.maintenance.source).toBe('mifflin');
    expect(m.calories.kcal).toBe(2040);
  });
});

describe('Caso B — M, 45 anos, 165 cm, 78 kg, inativa, perder 0,5 kg/sem', () => {
  const p = profile({ age: 45, sex: 'female', heightCm: 165, activityLevel: 'inactive' });
  const t = computeDailyTargets(p, 78, ON);

  it('IMC 28,6501 → 28,7 Sobrepeso; faixa 50,4–67,8 kg; 10,2 kg acima', () => {
    expect(t.bmi.value).toBeCloseTo(28.6501, 4);
    expect(roundTo(t.bmi.value, 1)).toBe(28.7);
    expect(t.bmi.cls.cls).toBe('overweight');
    expect(roundTo(t.bmi.healthyRange.minKg, 1)).toBe(50.4);
    expect(roundTo(t.bmi.healthyRange.maxKg, 1)).toBe(67.8);
    expect(roundTo(t.bmi.gap.kg, 1)).toBe(10.2);
  });

  it('EER = 2126,63 → meta 1580 kcal', () => {
    expect(t.maintenance.kcal).toBeCloseTo(2126.63, 2);
    expect(t.calories.kcal).toBe(1580);
  });

  it('macros: P 99 · C 178 · G 53; fibra 25 g', () => {
    expect(t.macros).toMatchObject({ proteinG: 99, carbsG: 178, fatG: 53 });
    expect(t.fiberG).toBe(25);
  });

  it('Mifflin: TMB 1425,25; ×1,2 = 1710,30 → 1160,30 < piso → meta 1200 (piso), perda ≈ 0,46 kg/sem', () => {
    const body = { sex: 'female' as const, ageYears: 45, heightCm: 165, weightKg: 78 };
    expect(mifflinBmr(body)).toBeCloseTo(1425.25, 9);
    expect(mifflinMaintenance({ ...body, activity: 'inactive' })).toBeCloseTo(1710.3, 9);
    const m = computeDailyTargets({ ...p, energyMethod: 'mifflin' }, 78, ON);
    expect(m.calories.kcal).toBe(1200);
    expect(m.calories.flags.floorApplied).toBe(true);
    expect(roundTo(m.calories.effectiveWeeklyLossKg, 2)).toBe(0.46);
  });

  it('micros pela faixa M 31–50', () => {
    expect(t.driBand).toBe('31-50');
    const iron = t.micros.find((m) => m.code === 'iron_mg');
    expect(iron).toEqual({ code: 'iron_mg', value: 18, kind: 'RDA' });
    const calcium = t.micros.find((m) => m.code === 'calcium_mg');
    expect(calcium?.value).toBe(1000);
  });
});

describe('Caso C — M, 18 anos, 160 cm, 55 kg, pouco ativa, perder 0,25 kg/sem', () => {
  const p = profile({
    age: 18,
    sex: 'female',
    heightCm: 160,
    activityLevel: 'low_active',
    weeklyRateKg: 0.25,
  });
  const t = computeDailyTargets(p, 55, ON);

  it('usa a equação 14–18 (+20): EER = 2175,31 → meta 1900', () => {
    expect(
      eer2023({ sex: 'female', ageYears: 18, heightCm: 160, weightKg: 55, activity: 'low_active' }),
    ).toBeCloseTo(2175.31, 2);
    expect(t.maintenance.kcal).toBeCloseTo(2175.31, 2);
    expect(t.calories.kcal).toBe(1900);
  });

  it('IMC 21,5 Peso normal, com aviso "já está na faixa saudável"', () => {
    expect(roundTo(t.bmi.value, 1)).toBe(21.5);
    expect(t.bmi.cls.cls).toBe('normal');
    expect(t.goal.availability.lose).toBe(true);
    expect(t.goal.availability.alreadyHealthyNotice).toBe(true);
  });

  it('DRIs da faixa 14–18: cálcio 1300, ferro 15, fósforo 1250, magnésio 360, zinco 9', () => {
    expect(t.driBand).toBe('14-18');
    const v = (code: string) => t.micros.find((m) => m.code === code)?.value;
    expect(v('calcium_mg')).toBe(1300);
    expect(v('iron_mg')).toBe(15);
    expect(v('phosphorus_mg')).toBe(1250);
    expect(v('magnesium_mg')).toBe(360);
    expect(v('zinc_mg')).toBe(9);
  });
});

describe('Caso D — 17 anos', () => {
  it('onboarding bloqueado ("app para maiores de 18")', () => {
    expect(isAgeAllowed(17)).toBe(false);
    expect(isAgeAllowed(18)).toBe(true);
    expect(() => computeDailyTargets(profile({ age: 17 }), 70, ON)).toThrow(
      'App para maiores de 18 anos',
    );
  });
});

describe('Caso E — IMC 17,5', () => {
  it('objetivo "emagrecer" indisponível', () => {
    const availability = goalAvailability({ bmi: 17.5, pregnantOrLactating: false });
    expect(availability.lose).toBe(false);
    expect(availability.loseBlockedBy).toBe('underweight');
    // 180 cm e 56,7 kg → IMC 17,5: as metas viram "manter".
    const t = computeDailyTargets(profile({ age: 30 }), 56.7, ON);
    expect(roundTo(t.bmi.value, 1)).toBe(17.5);
    expect(t.goal.effective).toBe('maintain');
    expect(t.calories.flags.maintenanceOnly).toBe(true);
  });
});

describe('Caso F — caso A escolhendo peso-meta 58 kg', () => {
  it('bloqueado (IMC 17,9); mínimo permitido 60,0 kg (59,94 arredondado para cima em 0,1)', () => {
    const check = checkTargetWeight({ targetKg: 58, heightCm: 180, currentKg: 90 });
    expect(check.ok).toBe(false);
    expect(check.error).toBe('below_min_bmi');
    expect(roundTo(check.targetBmi, 1)).toBe(17.9);
    expect(check.minAllowedKg).toBe(60.0);
    expect(minTargetWeightKg(180)).toBe(60.0);
    expect(checkTargetWeight({ targetKg: 60, heightCm: 180, currentKg: 90 }).ok).toBe(true);
    expect(checkTargetWeight({ targetKg: 59.9, heightCm: 180, currentKg: 90 }).ok).toBe(false);
  });
});

describe('Pizza — P 100 g, C 200 g, G 50 g', () => {
  it('1650 kcal de macros → 24,2% / 48,5% / 27,3%', () => {
    const split = macroEnergySplit({ protein_g: 100, carbs_g: 200, fat_g: 50 });
    expect(split.totalKcal).toBe(1650);
    expect(roundTo(split.pct.protein, 1)).toBe(24.2);
    expect(roundTo(split.pct.carbs, 1)).toBe(48.5);
    expect(roundTo(split.pct.fat, 1)).toBe(27.3);
    expect(split.pct.alcohol).toBe(0);
  });
});

describe('Tendência — (dia 0: 90,0) (1: 89,6) (2: 89,8) (4: 89,2)', () => {
  it('90,0000 → 89,9600 → 89,9440 → 89,8026', () => {
    const series = trendSeries([
      { date: '2026-01-01', weightKg: 90.0 },
      { date: '2026-01-02', weightKg: 89.6 },
      { date: '2026-01-03', weightKg: 89.8 },
      { date: '2026-01-05', weightKg: 89.2 },
    ]);
    expect(series.map((p) => roundTo(p.trendKg, 4))).toEqual([90.0, 89.96, 89.944, 89.8026]);
  });
});

describe('ANVISA', () => {
  it('sólido 650 mg sódio/100 g → "ALTO EM SÓDIO"', () => {
    expect(anvisaFlags({ sodium_mg: 650 }, 'g')).toEqual(['sodium']);
  });
  it('líquido 8 g açúcar adicionado/100 mL → "ALTO EM AÇÚCAR ADICIONADO"', () => {
    expect(anvisaFlags({ added_sugars_g: 8 }, 'ml')).toEqual(['added_sugars']);
  });
  it('sólido 5,9 g saturada/100 g → sem lupa', () => {
    expect(anvisaFlags({ sat_fat_g: 5.9 }, 'g')).toEqual([]);
  });
});

describe('Também testar (§5.8)', () => {
  it('metas recalculadas após nova pesagem', () => {
    const p = profile({ age: 30 });
    const before = computeDailyTargets(p, 90, ON);
    const after = computeDailyTargets(p, 85, ON);
    expect(after.maintenance.kcal).toBeCloseTo(3095.17 - 5 * 14.94, 2);
    expect(after.calories.kcal).toBe(2470);
    expect(after.calories.kcal).toBeLessThan(before.calories.kcal);
    expect(after.macros.proteinG).toBeLessThan(before.macros.proteinG);
  });

  it('aniversário muda a faixa de DRI (50 → 51 anos: ferro 18 → 8 mg)', () => {
    const p = profile({ age: 0, sex: 'female', birthDate: '1975-12-15', heightCm: 165 });
    const eve = computeDailyTargets(p, 70, '2026-12-14');
    const birthday = computeDailyTargets(p, 70, '2026-12-15');
    expect(eve.ageYears).toBe(50);
    expect(birthday.ageYears).toBe(51);
    expect(eve.micros.find((m) => m.code === 'iron_mg')?.value).toBe(18);
    expect(birthday.micros.find((m) => m.code === 'iron_mg')?.value).toBe(8);
    expect(birthday.fiberG).toBe(25); // max(25, AI 21)
  });

  it('aniversário de 19 anos troca a equação de EER e a faixa de DRI', () => {
    const p = profile({ age: 0, sex: 'female', birthDate: '2007-12-15', heightCm: 160 });
    const at18 = computeDailyTargets(p, 55, '2026-12-14');
    const at19 = computeDailyTargets(p, 55, '2026-12-15');
    expect(at18.driBand).toBe('14-18');
    expect(at19.driBand).toBe('19-30');
    expect(driValue('female', 19, 'iron_mg')).toBe(18);
    expect(at19.maintenance.kcal).toBeCloseTo(575.77 - 7.01 * 19 + 6.6 * 160 + 12.14 * 55, 6);
  });

  it('a soma das kcal dos macros fica a ±1% da meta', () => {
    for (const kcal of [1200, 1340, 1580, 1900, 2040, 2550, 3010, 3650]) {
      for (const split of Object.values(MACRO_PRESETS)) {
        const m = macroTargets({ kcal, split, weightKg: 70, heightCm: 170 });
        const sum = m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
        expect(Math.abs(sum - kcal) / kcal).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it('teto de déficit de 1000 kcal/dia', () => {
    const r = dailyCalorieTarget({
      sex: 'male',
      maintenanceKcal: 3600,
      weightKg: 150,
      goal: 'lose',
      weeklyRateKg: 1.0,
      pregnantOrLactating: false,
    });
    expect(r.plannedDeficitKcal).toBe(1000);
    expect(r.kcal).toBe(2600);
    expect(r.flags.deficitCapped).toBe(true);
    expect(r.flags.rateLimited).toBe(false);
  });

  it('regra de 1% do peso (60 kg, 1 kg/sem → 0,6 kg/sem)', () => {
    const r = dailyCalorieTarget({
      sex: 'female',
      maintenanceKcal: 2400,
      weightKg: 60,
      goal: 'lose',
      weeklyRateKg: 1.0,
      pregnantOrLactating: false,
    });
    expect(r.appliedWeeklyRateKg).toBeCloseTo(0.6, 9);
    expect(r.plannedDeficitKcal).toBeCloseTo(660, 9);
    expect(r.kcal).toBe(1740);
    expect(r.flags.rateLimited).toBe(true);
    expect(r.flags.deficitCapped).toBe(false);
  });

  it('fibra e limites usam as funções puras diretamente', () => {
    expect(fiberTargetG('male', 30)).toBe(38);
    expect(whoLimits(2550).sodiumMaxMg).toBe(2000);
    expect(healthyWeightRange(165).minKg).toBeCloseTo(50.36625, 5);
    expect(healthyRangeGap(78, 165).position).toBe('above');
    expect(classifyBmi(bmi(78, 165)).cls).toBe('overweight');
  });
});
