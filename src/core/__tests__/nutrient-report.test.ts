import { computeDailyTargets, type ProfileInput } from '../daily-targets';
import {
  buildNutrientReport,
  countLoggedDays,
  nutrientContributors,
  type NutrientReportRow,
  type ReportItem,
} from '../nutrient-report';
import type { NutrientCode, NutrientMap } from '../nutrients';
import { scaleNutrients } from '../portion';

// Caso A da §5.8: H, 30 anos, 180 cm, 90 kg, pouco ativo → 2.550 kcal; P 159 · C 287 · G 85 g.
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
const targets = computeDailyTargets(caseA, 90, '2026-12-02');

// Valores por 100 g da TACO 4ª ed. (iguais a src/data/taco.json). A TACO não traz vitamina D.
const ARROZ: NutrientMap = {
  water_g: 69.1,
  energy_kcal: 128,
  protein_g: 2.5,
  fat_g: 0.2,
  cholesterol_mg: 0,
  carbs_g: 28.1,
  fiber_g: 1.6,
  calcium_mg: 4,
  magnesium_mg: 2,
  manganese_mg: 0.3,
  phosphorus_mg: 18,
  iron_mg: 0.1,
  sodium_mg: 1,
  potassium_mg: 15,
  copper_mg: 0.02,
  zinc_mg: 0.5,
  retinol_ug: 0,
  thiamin_mg: 0,
  riboflavin_mg: 0,
  vit_b6_mg: 0,
  niacin_mg: 0,
  sat_fat_g: 0.2,
  mono_fat_g: 0,
  poly_fat_g: 0,
}; // 3 Arroz, tipo 1, cozido
const FEIJAO: NutrientMap = {
  water_g: 80.4,
  energy_kcal: 76,
  protein_g: 4.8,
  fat_g: 0.5,
  cholesterol_mg: 0,
  carbs_g: 13.6,
  fiber_g: 8.5,
  calcium_mg: 27,
  magnesium_mg: 42,
  manganese_mg: 0.28,
  phosphorus_mg: 87,
  iron_mg: 1.3,
  sodium_mg: 2,
  potassium_mg: 255,
  copper_mg: 0.19,
  zinc_mg: 0.7,
  retinol_ug: 0,
  thiamin_mg: 0.04,
  riboflavin_mg: 0,
  vit_b6_mg: 0,
  niacin_mg: 0,
  vit_c_mg: 0,
  sat_fat_g: 0.1,
  mono_fat_g: 0.1,
  poly_fat_g: 0.3,
}; // 561 Feijão, carioca, cozido
const OVO: NutrientMap = {
  water_g: 75.8,
  energy_kcal: 146,
  protein_g: 13.3,
  fat_g: 9.5,
  cholesterol_mg: 397,
  carbs_g: 0.6,
  fiber_g: 0,
  calcium_mg: 49,
  magnesium_mg: 11,
  manganese_mg: 0.02,
  phosphorus_mg: 184,
  iron_mg: 1.5,
  sodium_mg: 146,
  potassium_mg: 139,
  copper_mg: 0.04,
  zinc_mg: 1.2,
  retinol_ug: 32,
  thiamin_mg: 0.08,
  riboflavin_mg: 0.3,
  vit_b6_mg: 0,
  niacin_mg: 0,
  sat_fat_g: 2.9,
  mono_fat_g: 3.8,
  poly_fat_g: 1.1,
  trans_fat_g: 0.02,
}; // 488 Ovo, de galinha, inteiro, cozido/10minutos
const FIGADO: NutrientMap = {
  water_g: 55,
  energy_kcal: 225,
  protein_g: 29.9,
  fat_g: 9,
  cholesterol_mg: 601,
  carbs_g: 4.2,
  fiber_g: 0,
  calcium_mg: 6,
  magnesium_mg: 10,
  manganese_mg: 0.22,
  phosphorus_mg: 420,
  iron_mg: 5.8,
  sodium_mg: 82,
  potassium_mg: 309,
  copper_mg: 12.58,
  zinc_mg: 4,
  retinol_ug: 14574,
  vit_a_rae_ug: 14574,
  thiamin_mg: 0.21,
  riboflavin_mg: 2.69,
  vit_b6_mg: 0,
  niacin_mg: 11.92,
  sat_fat_g: 4.7,
  mono_fat_g: 2.2,
  poly_fat_g: 1.1,
  trans_fat_g: 0.11,
}; // 356 Carne, bovina, fígado, grelhado

const item = (
  date: string,
  foodId: string | null,
  name: string,
  per100: NutrientMap,
  grams: number,
): ReportItem => ({ date, foodId, name, nutrients: scaleNutrients(per100, grams) });

// Almoço de 30/11: arroz 150 g, feijão 100 g, ovo 50 g.
const LUNCH: ReportItem[] = [
  item('2026-11-30', 'taco:3', 'Arroz, tipo 1, cozido', ARROZ, 150),
  item('2026-11-30', 'taco:561', 'Feijão, carioca, cozido', FEIJAO, 100),
  item('2026-11-30', 'taco:488', 'Ovo, de galinha, inteiro, cozido/10minutos', OVO, 50),
];
const LIVER = item('2026-12-01', 'taco:356', 'Carne, bovina, fígado, grelhado', FIGADO, 100);

const rowOf = (rows: NutrientReportRow[], code: NutrientCode) => {
  const row = rows.find((r) => r.code === code);
  if (!row) throw new Error(code);
  return row;
};

describe('relatório de nutrientes do dia (§8.7)', () => {
  const report = buildNutrientReport(LUNCH, targets);
  const row = (code: NutrientCode) => rowOf(report.rows, code);

  it('somas iguais ao cálculo à mão (TACO × gramas ÷ 100)', () => {
    expect(report.loggedDays).toBe(1);
    // 128×1,5 + 76 + 146×0,5 = 192 + 76 + 73
    expect(row('energy_kcal').value).toBeCloseTo(341, 9);
    // 2,5×1,5 + 4,8 + 13,3×0,5 = 3,75 + 4,8 + 6,65
    expect(row('protein_g').value).toBeCloseTo(15.2, 9);
    expect(row('carbs_g').value).toBeCloseTo(42.15 + 13.6 + 0.3, 9);
    expect(row('fat_g').value).toBeCloseTo(0.3 + 0.5 + 4.75, 9);
    expect(row('fiber_g').value).toBeCloseTo(2.4 + 8.5, 9);
    expect(row('iron_mg').value).toBeCloseTo(0.15 + 1.3 + 0.75, 9);
    expect(row('calcium_mg').value).toBeCloseTo(6 + 27 + 24.5, 9);
    expect(row('sodium_mg').value).toBeCloseTo(1.5 + 2 + 73, 9);
    expect(row('potassium_mg').value).toBeCloseTo(22.5 + 255 + 69.5, 9);
    expect(row('retinol_ug').value).toBeCloseTo(16, 9);
  });

  it('um nutriente por linha, na ordem do catálogo, com o grupo', () => {
    expect(report.rows).toHaveLength(39);
    expect(report.rows[0]?.code).toBe('energy_kcal');
    expect(row('iron_mg').group).toBe('mineral');
    expect(row('vit_c_mg').group).toBe('vitamin');
  });

  it('cobertura: vitamina D sem dados na TACO; vitamina C e trans só em parte dos itens', () => {
    expect(row('vit_d_ug')).toMatchObject({
      value: undefined,
      coverage: 0,
      partial: false,
      status: null,
      percent: null,
    });
    // só o feijão tem vitamina C (0 mg): 76 de 341 kcal
    expect(row('vit_c_mg').value).toBe(0);
    expect(row('vit_c_mg').coverage).toBeCloseTo(76 / 341, 9);
    expect(row('vit_c_mg').partial).toBe(true);
    expect(row('vit_c_mg').status).toBe('below');
    // só o ovo tem gordura trans: 73 de 341 kcal
    expect(row('trans_fat_g').coverage).toBeCloseTo(73 / 341, 9);
    expect(row('iron_mg')).toMatchObject({ coverage: 1, partial: false });
  });

  it('metas, % e estados: meta aproximada, mínimo e limite', () => {
    expect(row('energy_kcal')).toMatchObject({
      goal: { value: 2550, kind: 'target' },
      goalSource: 'calories',
      status: 'adequate',
    });
    expect(row('energy_kcal').percent).toBeCloseTo((341 / 2550) * 100, 9);
    expect(row('protein_g')).toMatchObject({ goalSource: 'macros', status: 'below' });
    expect(row('fiber_g')).toMatchObject({ goal: { value: 38 }, goalSource: 'fiber' });
    expect(row('sodium_mg')).toMatchObject({
      goal: { value: 2000, kind: 'max' },
      goalSource: 'who',
      status: 'adequate',
    });
    expect(row('potassium_mg')).toMatchObject({ goal: { value: 3400 }, goalSource: 'ai' });
    expect(row('iron_mg')).toMatchObject({ goal: { value: 8 }, goalSource: 'rda' });
    expect(row('vit_k_ug').goalSource).toBe('ai');
    // informativos: sem meta nem estado
    expect(row('cholesterol_mg')).toMatchObject({ goal: undefined, status: null, percent: null });
    expect(row('cholesterol_mg').value).toBeCloseTo(198.5, 9);
  });

  it('referências extras: sal, AI e CDRR do sódio; OMS para potássio e fibra', () => {
    expect(row('sodium_mg').references).toEqual([
      { kind: 'salt_g', value: 5 },
      { kind: 'dri_ai', value: 1500 },
      { kind: 'cdrr', value: 2300 },
    ]);
    expect(row('potassium_mg').references).toEqual([{ kind: 'who_min', value: 3510 }]);
    expect(row('fiber_g').references).toEqual([{ kind: 'who_fiber', value: 25 }]);
    expect(row('iron_mg').references).toEqual([]);
  });

  it('UL comparado com a linha (escopo total) e notas dos que não valem para a comida', () => {
    expect(row('iron_mg').upperLimit).toEqual({ value: 45, scope: 'total' });
    expect(row('iron_mg').ulNote).toBeNull();
    // vitamina A: o UL é comparado pelo retinol
    expect(row('retinol_ug').upperLimit).toEqual({ value: 3000, scope: 'preformed_retinol' });
    expect(row('retinol_ug').status).toBe('adequate');
    expect(row('retinol_ug').percent).toBeCloseTo((16 / 3000) * 100, 9);
    expect(row('vit_a_rae_ug').upperLimit).toBeNull();
    expect(row('vit_a_rae_ug').ulNote).toEqual({ value: 3000, scope: 'preformed_retinol' });
    expect(row('magnesium_mg').ulNote).toEqual({ value: 350, scope: 'pharmacological_only' });
    expect(row('magnesium_mg').upperLimit).toBeNull();
    expect(row('vit_e_mg').ulNote?.scope).toBe('supplements_only');
    expect(row('niacin_mg').ulNote?.scope).toBe('synthetic_only');
    expect(row('folate_dfe_ug').ulNote?.scope).toBe('folic_acid_only');
  });

  it('rosca comparativa: energia dos macros consumidos × metas', () => {
    expect(report.macros.kcal.protein).toBeCloseTo(15.2 * 4, 9);
    expect(report.macros.kcal.fat).toBeCloseTo(5.55 * 9, 9);
    expect(report.targetMacros?.kcal).toEqual({ protein: 636, carbs: 1148, fat: 765, alcohol: 0 });
  });
});

describe('estados acima da meta, do limite e do UL', () => {
  it('fígado: retinol e cobre acima do UL; vitamina A (RAE) atinge a meta sem alerta', () => {
    const report = buildNutrientReport([LIVER], targets);
    const row = (code: NutrientCode) => rowOf(report.rows, code);
    expect(row('retinol_ug').status).toBe('above_ul');
    expect(row('copper_mg').status).toBe('above_ul');
    expect(row('vit_a_rae_ug').status).toBe('adequate');
    // niacina sintética: o UL (35 mg) não vale para a comida, mesmo com 11,9 mg aqui
    expect(row('niacin_mg').status).toBe('below');
  });

  it('energia acima da meta; sódio acima do limite; magnésio alto sem alerta de UL', () => {
    const big: ReportItem = {
      date: '2026-12-02',
      foodId: null,
      name: 'Banquete',
      nutrients: { energy_kcal: 3000, sodium_mg: 2500, magnesium_mg: 500, protein_g: 200 },
    };
    const report = buildNutrientReport([big], targets);
    const row = (code: NutrientCode) => rowOf(report.rows, code);
    expect(row('energy_kcal').status).toBe('above_goal');
    expect(row('sodium_mg').status).toBe('above_limit');
    expect(row('magnesium_mg').status).toBe('adequate');
    expect(row('protein_g').status).toBe('adequate');
  });
});

describe('semana: média por dia registrado', () => {
  const week = [...LUNCH, LIVER];

  it('dias sem registro não puxam a média para baixo', () => {
    const report = buildNutrientReport(week, targets);
    const row = (code: NutrientCode) => rowOf(report.rows, code);
    expect(report.loggedDays).toBe(2);
    expect(row('energy_kcal').value).toBeCloseTo((341 + 225) / 2, 9);
    // retinol: (16 + 14.574) ÷ 2 = 7.295 µg/dia, acima do UL
    expect(row('retinol_ug').value).toBeCloseTo(7295, 9);
    expect(row('retinol_ug').status).toBe('above_ul');
    // cobre: (0,24 + 12,58) ÷ 2 = 6,41 mg/dia, abaixo do UL de 10 mg
    expect(row('copper_mg').value).toBeCloseTo(6.41, 9);
    expect(row('copper_mg').status).toBe('adequate');
    expect(report.macros.kcal.protein).toBeCloseTo(((15.2 + 29.9) / 2) * 4, 9);
  });

  it('conta dias distintos', () => {
    expect(countLoggedDays(week)).toBe(2);
    expect(countLoggedDays([])).toBe(0);
  });
});

describe('sem metas ou sem itens', () => {
  it('sem metas (sem pesagem): valores sem meta, estado nem UL', () => {
    const report = buildNutrientReport(LUNCH, null);
    expect(report.targetMacros).toBeNull();
    const energy = rowOf(report.rows, 'energy_kcal');
    expect(energy).toMatchObject({ goal: undefined, goalSource: null, status: null });
    expect(energy.value).toBeCloseTo(341, 9);
    expect(rowOf(report.rows, 'retinol_ug')).toMatchObject({ upperLimit: null, status: null });
    // sem a meta e sem a tabela de DRIs da pessoa, só a CDRR (fixa) fica
    expect(rowOf(report.rows, 'sodium_mg').references).toEqual([{ kind: 'cdrr', value: 2300 }]);
  });

  it('sem itens: nada somado e macros zerados', () => {
    const report = buildNutrientReport([], targets);
    expect(report.loggedDays).toBe(0);
    expect(report.rows.every((r) => r.value === undefined && !r.partial)).toBe(true);
    expect(report.macros.totalKcal).toBe(0);
  });
});

describe('quem mais contribuiu', () => {
  it('ordena pela quantidade, com a fração do total', () => {
    const iron = nutrientContributors(LUNCH, 'iron_mg');
    expect(iron.total).toBeCloseTo(2.2, 9);
    expect(iron.contributors.map((c) => c.name)).toEqual([
      'Feijão, carioca, cozido',
      'Ovo, de galinha, inteiro, cozido/10minutos',
      'Arroz, tipo 1, cozido',
    ]);
    expect(iron.contributors[0]?.share).toBeCloseTo(1.3 / 2.2, 9);
    expect(iron.missing).toEqual([]);
    expect(iron.coverage).toBe(1);
  });

  it('itens sem o dado ficam à parte; zeros saem da lista', () => {
    const vitC = nutrientContributors(LUNCH, 'vit_c_mg');
    expect(vitC.total).toBe(0);
    expect(vitC.contributors).toEqual([]);
    expect(vitC.missing).toEqual([
      'Arroz, tipo 1, cozido',
      'Ovo, de galinha, inteiro, cozido/10minutos',
    ]);
    const vitD = nutrientContributors(LUNCH, 'vit_d_ug');
    expect(vitD.total).toBeUndefined();
    expect(vitD.coverage).toBe(0);
  });

  it('o mesmo alimento soma todas as vezes; adição rápida pelo nome', () => {
    const items: ReportItem[] = [
      ...LUNCH,
      item('2026-11-30', 'taco:3', 'Arroz, tipo 1, cozido', ARROZ, 100),
      { date: '2026-11-30', foodId: null, name: 'Suco ', nutrients: { potassium_mg: 100 } },
      { date: '2026-11-30', foodId: null, name: 'suco', nutrients: { potassium_mg: 50 } },
      { date: '2026-11-30', foodId: null, name: 'Água de coco', nutrients: { potassium_mg: 150 } },
    ];
    const potassium = nutrientContributors(items, 'potassium_mg');
    // empate em 150 mg: ordem alfabética
    expect(potassium.contributors.slice(1, 3).map((c) => c.name)).toEqual([
      'Água de coco',
      'Suco ',
    ]);
    // o arroz aparece duas vezes, sem vitamina C nas duas: entra uma vez entre os sem dado
    expect(nutrientContributors(items, 'vit_c_mg').missing).toEqual([
      'Água de coco',
      'Arroz, tipo 1, cozido',
      'Ovo, de galinha, inteiro, cozido/10minutos',
      'Suco ',
    ]);
    const rice = potassium.contributors.find((c) => c.key === 'taco:3');
    expect(rice?.amount).toBeCloseTo(15 * 2.5, 9);
    const juice = potassium.contributors.find((c) => c.key === 'name:suco');
    expect(juice?.amount).toBe(150);
    expect(juice?.name).toBe('Suco ');
  });

  it('alimento com o dado em um registro e sem em outro: só entre quem contribuiu', () => {
    // registros guardam cópia dos nutrientes; um alimento próprio editado pode ter os dois casos
    const items: ReportItem[] = [
      {
        date: '2026-11-30',
        foodId: 'user:1',
        name: 'Suco da casa',
        nutrients: { energy_kcal: 50 },
      },
      {
        date: '2026-11-30',
        foodId: 'user:1',
        name: 'Suco da casa',
        nutrients: { energy_kcal: 50, vit_c_mg: 30 },
      },
    ];
    const vitC = nutrientContributors(items, 'vit_c_mg');
    expect(vitC.contributors.map((c) => c.key)).toEqual(['user:1']);
    expect(vitC.missing).toEqual([]);
    expect(vitC.coverage).toBe(0.5);
  });

  it('semana: quantidade por dia registrado', () => {
    const retinol = nutrientContributors([...LUNCH, LIVER], 'retinol_ug');
    expect(retinol.loggedDays).toBe(2);
    expect(retinol.total).toBeCloseTo(7295, 9);
    expect(retinol.contributors[0]).toMatchObject({ key: 'taco:356', amount: 7287 });
    expect(retinol.contributors[0]?.share).toBeCloseTo(14574 / 14590, 9);
  });

  it('sem itens', () => {
    const empty = nutrientContributors([], 'iron_mg');
    expect(empty).toMatchObject({ loggedDays: 0, total: undefined, contributors: [], missing: [] });
  });
});
