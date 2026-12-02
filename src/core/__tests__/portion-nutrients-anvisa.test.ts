import { ANVISA_LIMITS, anvisaFlags, isUltraProcessed } from '../anvisa';
import {
  isNutrientCode,
  macroEnergySplit,
  NUTRIENT_CODES,
  NUTRIENTS,
  type NutrientMap,
} from '../nutrients';
import {
  isPartialCoverage,
  nutrientCoverage,
  scaleNutrients,
  sumNutrients,
  totalsWithCoverage,
} from '../portion';

describe('catálogo de nutrientes (§6.1)', () => {
  it('39 códigos, cada um com unidade, casas e tipo de meta (rótulo em src/i18n)', () => {
    expect(NUTRIENT_CODES).toHaveLength(39);
    for (const code of NUTRIENT_CODES) {
      const info = NUTRIENTS[code];
      expect(info.code).toBe(code);
      expect(['kcal', 'g', 'mg', 'µg']).toContain(info.unit);
      expect(['min', 'max', 'target', 'info']).toContain(info.goalType);
    }
    expect(NUTRIENTS.sodium_mg.goalType).toBe('max');
    expect(NUTRIENTS.fiber_g.goalType).toBe('min');
    expect(NUTRIENTS.trans_fat_g.decimals).toBe(2);
    expect(isNutrientCode('vit_d_ug')).toBe(true);
    expect(isNutrientCode('biotin_ug')).toBe(false);
  });

  it('divisão de energia dos macros com álcool', () => {
    const s = macroEnergySplit({ protein_g: 10, carbs_g: 10, fat_g: 0, alcohol_g: 10 });
    expect(s.kcal).toEqual({ protein: 40, carbs: 40, fat: 0, alcohol: 70 });
    expect(s.totalKcal).toBe(150);
    expect(s.pct.alcohol).toBeCloseTo(46.6667, 4);
  });

  it('sem energia: porcentagens 0; negativos são erro', () => {
    expect(macroEnergySplit({ protein_g: 0, carbs_g: 0, fat_g: 0 }).pct).toEqual({
      protein: 0,
      carbs: 0,
      fat: 0,
      alcohol: 0,
    });
    expect(() => macroEnergySplit({ protein_g: -1, carbs_g: 0, fat_g: 0 })).toThrow(RangeError);
  });
});

describe('porções, totais e cobertura', () => {
  const rice: NutrientMap = { energy_kcal: 128, protein_g: 2.5, carbs_g: 28.1, fat_g: 0.2 };

  it('escala os valores por 100 g para a quantidade, mantendo desconhecidos ausentes', () => {
    const portion = scaleNutrients(rice, 150);
    expect(portion.energy_kcal).toBeCloseTo(192, 9);
    expect(portion.carbs_g).toBeCloseTo(42.15, 9);
    expect(portion).not.toHaveProperty('vit_d_ug');
    expect(scaleNutrients(rice, 0).energy_kcal).toBe(0);
    expect(() => scaleNutrients(rice, -1)).toThrow(RangeError);
  });

  it('soma só valores conhecidos (desconhecido ≠ 0)', () => {
    const total = sumNutrients([
      { energy_kcal: 100, vit_d_ug: 1 },
      { energy_kcal: 300 },
      { energy_kcal: 0, vit_d_ug: 0 },
    ]);
    expect(total).toEqual({ energy_kcal: 400, vit_d_ug: 1 });
    expect(sumNutrients([])).toEqual({});
  });

  it('cobertura = kcal dos itens com o dado ÷ kcal total', () => {
    const items: NutrientMap[] = [{ energy_kcal: 300, vit_d_ug: 1 }, { energy_kcal: 100 }];
    expect(nutrientCoverage(items, 'vit_d_ug')).toBe(0.75);
    expect(nutrientCoverage(items, 'energy_kcal')).toBe(1);
    expect(nutrientCoverage([], 'vit_d_ug')).toBe(1);
    // energia total 0 → fração de itens com o dado
    expect(
      nutrientCoverage([{ energy_kcal: 0, sodium_mg: 5 }, { water_g: 200 }], 'sodium_mg'),
    ).toBe(0.5);
    // energia desconhecida em algum item → fração de itens (a própria energia fica parcial)
    const unknownEnergy: NutrientMap[] = [{ energy_kcal: 500, protein_g: 20 }, { protein_g: 10 }];
    expect(nutrientCoverage(unknownEnergy, 'energy_kcal')).toBe(0.5);
    expect(nutrientCoverage(unknownEnergy, 'protein_g')).toBe(1);
    const { totals, coverage } = totalsWithCoverage(items);
    expect(totals.energy_kcal).toBe(400);
    expect(coverage.vit_d_ug).toBe(0.75);
    expect(isPartialCoverage(coverage.vit_d_ug)).toBe(true);
    expect(isPartialCoverage(coverage.energy_kcal)).toBe(false);
  });
});

describe('ANVISA e NOVA', () => {
  it('limites do Anexo XV', () => {
    expect(ANVISA_LIMITS.solid).toEqual({ added_sugars_g: 15, sat_fat_g: 6, sodium_mg: 600 });
    expect(ANVISA_LIMITS.liquid).toEqual({ added_sugars_g: 7.5, sat_fat_g: 3, sodium_mg: 300 });
  });

  it('limite exato gera selo; líquido usa limites menores; desconhecido não gera', () => {
    expect(anvisaFlags({ added_sugars_g: 15, sat_fat_g: 6, sodium_mg: 600 }, 'g')).toEqual([
      'added_sugars',
      'saturated_fat',
      'sodium',
    ]);
    expect(anvisaFlags({ sat_fat_g: 3, sodium_mg: 299 }, 'ml')).toEqual(['saturated_fat']);
    expect(anvisaFlags({ sat_fat_g: 3 }, 'g')).toEqual([]);
    expect(anvisaFlags({}, 'g')).toEqual([]);
  });

  it('NOVA 4 = ultraprocessado', () => {
    expect(isUltraProcessed(4)).toBe(true);
    expect(isUltraProcessed(3)).toBe(false);
    expect(isUltraProcessed(null)).toBe(false);
    expect(isUltraProcessed(undefined)).toBe(false);
  });
});
