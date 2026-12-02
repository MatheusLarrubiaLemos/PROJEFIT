import {
  AMDR,
  allowedWeeklyRates,
  CALORIE_FLOOR_KCAL,
  clampWeeklyRate,
  dailyCalorieTarget,
  defaultWaterGoalMl,
  fiberTargetG,
  iomFiberAiG,
  iomTotalWaterAiL,
  macroSplitFor,
  macroTargets,
  MACRO_PRESETS,
  potassiumTargetMg,
  proteinFloorG,
  RECOMMENDED_WEEKLY_RATE,
  validateMacroSplit,
  whoLimits,
  WHO_POTASSIUM_MIN_MG,
} from '../targets';

describe('ritmos permitidos (regra de 1%)', () => {
  it('mostra só os ritmos ≤ 1% do peso', () => {
    expect(allowedWeeklyRates(120)).toEqual([0.25, 0.5, 0.75, 1.0]);
    expect(allowedWeeklyRates(100)).toEqual([0.25, 0.5, 0.75, 1.0]);
    expect(allowedWeeklyRates(75)).toEqual([0.25, 0.5, 0.75]);
    expect(allowedWeeklyRates(60)).toEqual([0.25, 0.5]);
    expect(allowedWeeklyRates(49.9)).toEqual([0.25]);
    expect(RECOMMENDED_WEEKLY_RATE).toBe(0.5);
    expect(() => allowedWeeklyRates(0)).toThrow(RangeError);
  });

  it('ritmo fora da regra vira o maior permitido (o que a tela mostra marcado)', () => {
    expect(clampWeeklyRate(0.5, 90)).toBe(0.5);
    expect(clampWeeklyRate(1.0, 60)).toBe(0.5);
    expect(clampWeeklyRate(0.5, 45)).toBe(0.25);
    expect(clampWeeklyRate(0.75, 20)).toBe(0.25); // nenhum permitido: o menor ritmo
  });
});

describe('meta de calorias', () => {
  const base = {
    sex: 'female' as const,
    maintenanceKcal: 2100,
    weightKg: 80,
    goal: 'lose' as const,
    weeklyRateKg: 0.5 as const,
    pregnantOrLactating: false,
  };

  it('manter: meta = manutenção arredondada, sem perda', () => {
    const r = dailyCalorieTarget({ ...base, goal: 'maintain', maintenanceKcal: 2126.63 });
    expect(r.kcal).toBe(2130);
    expect(r.effectiveWeeklyLossKg).toBe(0);
    expect(r.flags.maintenanceOnly).toBe(true);
    expect(r.appliedWeeklyRateKg).toBe(0);
  });

  it('gestante ou lactante: sem déficit, mesmo com objetivo emagrecer', () => {
    const r = dailyCalorieTarget({ ...base, pregnantOrLactating: true });
    expect(r.kcal).toBe(2100);
    expect(r.flags.maintenanceOnly).toBe(true);
  });

  it('piso de 1.200 (M) e 1.500 (H)', () => {
    expect(CALORIE_FLOOR_KCAL).toEqual({ male: 1500, female: 1200 });
    const f = dailyCalorieTarget({ ...base, maintenanceKcal: 1500 });
    expect(f.kcal).toBe(1200);
    expect(f.flags.floorApplied).toBe(true);
    const m = dailyCalorieTarget({ ...base, sex: 'male', maintenanceKcal: 1900 });
    expect(m.kcal).toBe(1500);
    expect(m.flags.floorApplied).toBe(true);
  });

  it('manutenção abaixo do piso: a meta não passa da manutenção', () => {
    const r = dailyCalorieTarget({ ...base, maintenanceKcal: 1150 });
    expect(r.kcal).toBe(1150);
    expect(r.flags.floorApplied).toBe(true);
    expect(r.effectiveWeeklyLossKg).toBe(0);
  });

  it('perda semanal efetiva usa a meta já arredondada', () => {
    const r = dailyCalorieTarget({ ...base, maintenanceKcal: 3095.17, sex: 'male', weightKg: 90 });
    expect(r.kcal).toBe(2550);
    expect(r.effectiveWeeklyLossKg).toBeCloseTo(((3095.17 - 2550) * 7) / 7700, 9);
  });

  it('entradas inválidas', () => {
    expect(() => dailyCalorieTarget({ ...base, maintenanceKcal: 0 })).toThrow(RangeError);
    expect(() => dailyCalorieTarget({ ...base, weightKg: -1 })).toThrow(RangeError);
  });
});

describe('macronutrientes', () => {
  it('presets dentro da AMDR e do teto de gordura da OMS', () => {
    for (const split of Object.values(MACRO_PRESETS)) {
      expect(validateMacroSplit(split)).toEqual({ valid: true, warnings: [] });
    }
    expect(AMDR.protein).toEqual({ min: 10, max: 35 });
  });

  it('personalizado: soma 100 e avisos de AMDR e OMS', () => {
    expect(validateMacroSplit({ proteinPct: 40, carbsPct: 25, fatPct: 35 })).toEqual({
      valid: true,
      warnings: ['protein_outside_amdr', 'carbs_outside_amdr', 'fat_above_who'],
    });
    expect(validateMacroSplit({ proteinPct: 20, carbsPct: 70, fatPct: 10 }).warnings).toEqual([
      'carbs_outside_amdr',
      'fat_outside_amdr',
    ]);
    expect(validateMacroSplit({ proteinPct: 30, carbsPct: 40, fatPct: 40 }).warnings).toEqual([
      'carbs_outside_amdr',
      'fat_outside_amdr',
      'fat_above_who',
    ]);
    expect(validateMacroSplit({ proteinPct: 30, carbsPct: 30, fatPct: 30 }).valid).toBe(false);
    expect(validateMacroSplit({ proteinPct: -10, carbsPct: 80, fatPct: 30 }).valid).toBe(false);
    expect(validateMacroSplit({ proteinPct: Number.NaN, carbsPct: 70, fatPct: 30 }).valid).toBe(
      false,
    );
  });

  it('escolha do preset', () => {
    expect(macroSplitFor('high_protein')).toEqual({ proteinPct: 30, carbsPct: 45, fatPct: 25 });
    const custom = { proteinPct: 25, carbsPct: 50, fatPct: 25 };
    expect(macroSplitFor('custom', custom)).toBe(custom);
    expect(() => macroSplitFor('custom', null)).toThrow('exige a divisão');
  });

  it('piso de proteína: 0,8 g × min(peso, peso no IMC 25)', () => {
    expect(proteinFloorG(90, 180)).toBeCloseTo(0.8 * 81, 9);
    expect(proteinFloorG(60, 180)).toBeCloseTo(48, 9);
    expect(() => proteinFloorG(0, 180)).toThrow(RangeError);
  });

  it('se o preset der menos proteína que o piso, sobe a proteína e tira do carboidrato', () => {
    // 200 cm → peso no IMC 25 = 100 kg → piso 80 g; Mais carboidrato a 1.200 kcal dá só 60 g.
    const m = macroTargets({
      kcal: 1200,
      split: MACRO_PRESETS.high_carb,
      weightKg: 110,
      heightCm: 200,
    });
    expect(m.proteinFloorApplied).toBe(true);
    expect(m.proteinG).toBe(80);
    expect(m.carbsG).toBe(145); // 165 − 20
    expect(m.fatG).toBe(33);
    expect(m.split.proteinPct).toBeCloseTo((80 * 4 * 100) / 1200, 9);
    expect(m.split.carbsPct).toBeCloseTo((145 * 4 * 100) / 1200, 9);
    expect(m.split.fatPct).toBe(25);
    expect(m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9).toBe(1197);
  });

  it('divisão personalizada extrema: se o carboidrato não basta, o resto sai da gordura', () => {
    // P 5% / C 0% / G 95% a 1.200 kcal: piso de 64,8 g (259,2 kcal) contra 15 g (60 kcal).
    const m = macroTargets({
      kcal: 1200,
      split: { proteinPct: 5, carbsPct: 0, fatPct: 95 },
      weightKg: 90,
      heightCm: 180,
    });
    expect(m.proteinFloorApplied).toBe(true);
    expect(m.proteinG).toBe(65);
    expect(m.carbsG).toBe(0);
    expect(m.fatG).toBe(Math.round((1140 - 199.2) / 9));
    const pctSum = m.split.proteinPct + m.split.carbsPct + m.split.fatPct;
    expect(pctSum).toBeCloseTo(100, 9);
    // piso maior que toda a energia (caso teórico): a proteína fica limitada à meta
    const tiny = macroTargets({
      kcal: 100,
      split: { proteinPct: 10, carbsPct: 45, fatPct: 45 },
      weightKg: 90,
      heightCm: 180,
    });
    expect(tiny.proteinG).toBe(25);
    expect(tiny.carbsG + tiny.fatG).toBe(0);
  });

  it('meta inválida ou divisão que não soma 100', () => {
    const args = { split: MACRO_PRESETS.balanced, weightKg: 70, heightCm: 170 };
    expect(() => macroTargets({ ...args, kcal: 0 })).toThrow(RangeError);
    expect(() =>
      macroTargets({ ...args, kcal: 2000, split: { proteinPct: 50, carbsPct: 50, fatPct: 50 } }),
    ).toThrow('somar 100%');
  });
});

describe('fibra, limites da OMS, potássio e água', () => {
  it('AI de fibra do IOM por sexo e faixa, e meta = max(25, AI)', () => {
    expect([18, 30, 50, 51, 71].map((a) => iomFiberAiG('male', a))).toEqual([38, 38, 38, 30, 30]);
    expect([18, 19, 50, 51, 80].map((a) => iomFiberAiG('female', a))).toEqual([26, 25, 25, 21, 21]);
    expect(fiberTargetG('male', 60)).toBe(30);
    expect(fiberTargetG('female', 18)).toBe(26);
    expect(fiberTargetG('female', 60)).toBe(25);
  });

  it('limites da OMS proporcionais à meta de calorias', () => {
    const l = whoLimits(2000);
    expect(l.freeSugarsMaxG).toBe(50);
    expect(l.freeSugarsIdealG).toBe(25);
    expect(l.satFatMaxG).toBeCloseTo(22.2222, 4);
    expect(l.transFatMaxG).toBeCloseTo(2.2222, 4);
    expect(l.sodiumMaxMg).toBe(2000);
    expect(() => whoLimits(0)).toThrow(RangeError);
  });

  it('potássio: AI do IOM (e recomendação da OMS informativa)', () => {
    expect(potassiumTargetMg('male', 30)).toBe(3400);
    expect(potassiumTargetMg('male', 18)).toBe(3000);
    expect(potassiumTargetMg('female', 40)).toBe(2600);
    expect(potassiumTargetMg('female', 18)).toBe(2300);
    expect(WHO_POTASSIUM_MIN_MG).toBe(3510);
  });

  it('água: AI total do IOM (informativa) e meta padrão 3.000 / 2.200 mL da §5.4', () => {
    expect(iomTotalWaterAiL('male', 30)).toBe(3.7);
    expect(iomTotalWaterAiL('male', 18)).toBe(3.3);
    expect(iomTotalWaterAiL('female', 30)).toBe(2.7);
    expect(iomTotalWaterAiL('female', 18)).toBe(2.3);
    expect(defaultWaterGoalMl('male')).toBe(3000);
    expect(defaultWaterGoalMl('female')).toBe(2200);
  });
});
