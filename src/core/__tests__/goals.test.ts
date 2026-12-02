import { computeDailyTargets, type ProfileInput } from '../daily-targets';
import { goalOf, nutrientGoals, percentOfGoal } from '../goals';

// Caso A da §5.8: H, 30 anos, 180 cm, 90 kg, pouco ativo, perder 0,5 kg/sem → 2.550 kcal.
const caseA: ProfileInput = {
  sex: 'male',
  birthDate: '1996-06-01',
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
};
const goals = nutrientGoals(computeDailyTargets(caseA, 90, '2026-12-02'));

describe('meta diária de cada nutriente', () => {
  it('energia e macros (meta aproximada; proteína é mínimo)', () => {
    expect(goals.energy_kcal).toEqual({ value: 2550, kind: 'target' });
    // gramas arredondadas, como na §5.8 (P 159 · C 287 · G 85)
    expect(goals.protein_g).toEqual({ value: 159, kind: 'min' });
    expect(goals.carbs_g).toEqual({ value: 287, kind: 'target' });
    expect(goals.fat_g).toEqual({ value: 85, kind: 'target' });
  });

  it('fibra, limites da OMS e potássio', () => {
    expect(goals.fiber_g).toEqual({ value: 38, kind: 'min' });
    // vale o limite da OMS (< 2.000 mg), não a AI de 1.500 mg da tabela de DRIs
    expect(goals.sodium_mg).toEqual({ value: 2000, kind: 'max' });
    expect(goals.added_sugars_g?.value).toBeCloseTo((2550 * 0.1) / 4, 9);
    expect(goals.sat_fat_g?.value).toBeCloseTo((2550 * 0.1) / 9, 9);
    expect(goals.trans_fat_g?.value).toBeCloseTo((2550 * 0.01) / 9, 9);
    expect(goals.potassium_mg).toEqual({ value: 3400, kind: 'min' });
  });

  it('micros pela DRI da faixa (H 19–30/31–50: cálcio 1.000 mg, ferro 8 mg)', () => {
    expect(goals.calcium_mg).toEqual({ value: 1000, kind: 'min' });
    expect(goals.iron_mg).toEqual({ value: 8, kind: 'min' });
  });

  it('informativos ficam sem meta', () => {
    expect(goals.sugars_g).toBeUndefined();
    expect(goals.water_g).toBeUndefined();
    expect(goalOf('sugars_g', 50)).toBeUndefined();
    expect(goalOf('fiber_g', 25)).toEqual({ value: 25, kind: 'min' });
  });

  it('% da meta', () => {
    expect(percentOfGoal(19, goals.fiber_g)).toBeCloseTo(50, 9);
    expect(percentOfGoal(5, goals.sugars_g)).toBeNull();
    expect(percentOfGoal(5, { value: 0, kind: 'min' })).toBeNull();
  });
});
