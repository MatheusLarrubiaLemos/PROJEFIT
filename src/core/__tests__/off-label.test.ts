import cocaZero from './fixtures/off/coca-zero.json';
import farofa from './fixtures/off/farofa.json';
import lamen from './fixtures/off/lamen.json';
import leiteCondensado from './fixtures/off/leite-condensado.json';
import leiteIntegral from './fixtures/off/leite-integral.json';
import margarina from './fixtures/off/margarina.json';
import nescau from './fixtures/off/nescau.json';

import { anvisaFlags } from '../anvisa';
import {
  checkDeclaredEnergy,
  ENERGY_CHECK,
  energyCheckFor,
  labelOtherNutrient,
  labelPer100,
  type LabelPer100,
} from '../label';
import { offBasis, offPer100, parsePackageQuantity } from '../off';

describe('Open Food Facts → catálogo (respostas reais, §6.3)', () => {
  it('margarina: gramas viram mg e µg; o que não veio fica desconhecido', () => {
    const per100 = offPer100(margarina.product.nutriments);
    expect(per100).toEqual({
      energy_kcal: 720,
      fat_g: 80,
      added_sugars_g: 0,
      sat_fat_g: 24,
      trans_fat_g: 0,
      mono_fat_g: 20,
      poly_fat_g: 37,
      cholesterol_mg: 0,
      selenium_ug: 51,
      vit_a_rae_ug: 450,
      sodium_mg: 600,
    });
    // Proteína e carboidrato não estão no cadastro: desconhecidos, não zero.
    expect(per100.protein_g).toBeUndefined();
    expect(offBasis(margarina.product.nutrition_data_per, margarina.product.quantity)).toBe('g');
    // Lupa (IN 75/2020): saturada 24 g ≥ 6 g e sódio 600 mg ≥ 600 mg (sólido).
    expect(anvisaFlags(per100, 'g')).toEqual(['saturated_fat', 'sodium']);
  });

  it('leite integral: "100ml" → base mL; cálcio 0,12 g = 120 mg', () => {
    const p = leiteIntegral.product;
    expect(offBasis(p.nutrition_data_per, p.quantity)).toBe('ml');
    expect(offPer100(p.nutriments)).toEqual({
      energy_kcal: 58,
      protein_g: 3.1,
      carbs_g: 4.6,
      fat_g: 3,
      fiber_g: 0,
      sugars_g: 4.6,
      added_sugars_g: 0,
      sat_fat_g: 1.9,
      calcium_mg: 120,
      sodium_mg: 61,
    });
  });

  it('refrigerante cadastrado "por 100 g" com embalagem de 2 L → base mL; álcool 0 % vol = 0 g', () => {
    const p = cocaZero.product;
    expect(p.nutrition_data_per).toBe('100g');
    expect(offBasis(p.nutrition_data_per, p.quantity)).toBe('ml');
    const per100 = offPer100(p.nutriments);
    expect(per100).toMatchObject({ energy_kcal: 0, sugars_g: 0, sodium_mg: 14, alcohol_g: 0 });
    expect(anvisaFlags(per100, 'ml')).toEqual([]);
  });

  it('leite condensado: 45 g de açúcar adicionado → "ALTO EM AÇÚCAR ADICIONADO"', () => {
    const per100 = offPer100(leiteCondensado.product.nutriments);
    expect(per100).toMatchObject({ energy_kcal: 305, added_sugars_g: 45, sodium_mg: 125 });
    expect(anvisaFlags(per100, 'g')).toEqual(['added_sugars']);
    expect(anvisaFlags(offPer100(farofa.product.nutriments), 'g')).toEqual([]);
  });

  it('só valores do produto preparado: nada "como vendido"; os do preparado só quando pedidos', () => {
    expect(offPer100(nescau.product.nutriments)).toEqual({});
    expect(offPer100(nescau.product.nutriments, 'prepared')).toEqual({
      energy_kcal: 86,
      protein_g: 3.5,
      carbs_g: 13,
      fat_g: 2.1,
      fiber_g: 0.4,
      sugars_g: 12,
      added_sugars_g: 7,
      sat_fat_g: 1.3,
      vit_a_rae_ug: 0.0001,
      sodium_mg: 51,
    });
    expect(offPer100(lamen.product.nutriments, 'prepared')).toMatchObject({
      energy_kcal: 80,
      sodium_mg: 293,
      trans_fat_g: 0,
    });
  });

  it('sem kcal usa kJ ÷ 4,184; sem sódio usa sal ÷ 2,5; números em texto valem; lixo é ignorado', () => {
    expect(offPer100({ 'energy-kj_100g': 418.4, salt_100g: 1.5 })).toEqual({
      energy_kcal: 100,
      sodium_mg: 600,
    });
    expect(offPer100({ energy_100g: 836.8 })).toEqual({ energy_kcal: 200 });
    expect(offPer100({ 'energy-kcal_100g': 50, 'energy-kj_100g': 9999 })).toEqual({
      energy_kcal: 50,
    });
    expect(
      offPer100({
        proteins_100g: '3.5',
        fat_100g: -1,
        fiber_100g: 'muito',
        sugars_100g: '',
        carbohydrates_100g: Number.NaN,
        alcohol_100g: 5,
        'nova-group_100g': 4,
      }),
    ).toEqual({ protein_g: 3.5 });
  });
});

describe('conteúdo da embalagem e base', () => {
  it.each([
    ['350 g', { amount: 350, basis: 'g' }],
    ['85g', { amount: 85, basis: 'g' }],
    ['41.5 g', { amount: 41.5, basis: 'g' }],
    ['1 kg', { amount: 1000, basis: 'g' }],
    ['500 mg', { amount: 0.5, basis: 'g' }],
    ['2 L', { amount: 2000, basis: 'ml' }],
    ['1,5 l', { amount: 1500, basis: 'ml' }],
    ['33 cl', { amount: 330, basis: 'ml' }],
    ['2 dl', { amount: 200, basis: 'ml' }],
    ['200 mL', { amount: 200, basis: 'ml' }],
    ['250 g (241 ml)', { amount: 250, basis: 'g' }],
    ['6 x 200 ml', { amount: 1200, basis: 'ml' }],
    ['3×85g', { amount: 255, basis: 'g' }],
  ] as const)('%s', (text, expected) => {
    expect(parsePackageQuantity(text)).toEqual(expected);
  });

  it('sem medida reconhecível → null', () => {
    expect(parsePackageQuantity(null)).toBeNull();
    expect(parsePackageQuantity('')).toBeNull();
    expect(parsePackageQuantity('1 unidade')).toBeNull();
    expect(parsePackageQuantity('350 gramas')).toBeNull();
    expect(parsePackageQuantity('0 g')).toBeNull();
  });

  it('base: "100ml" (com espaço ou maiúsculas), senão a medida da embalagem, senão g', () => {
    expect(offBasis('100 mL', null)).toBe('ml');
    expect(offBasis('serving', '1 L')).toBe('ml');
    expect(offBasis(undefined, undefined)).toBe('g');
  });
});

describe('rótulo → catálogo (§7.9)', () => {
  const per100: LabelPer100 = {
    energy_kcal: 305,
    carbs_g: 55,
    total_sugars_g: 55,
    added_sugars_g: 45,
    protein_g: 8,
    fat_g: 6,
    sat_fat_g: 4,
    trans_fat_g: null,
    fiber_g: 0,
    sodium_mg: 125,
  };

  it('linhas obrigatórias viram códigos; linha ausente (null) fica ausente', () => {
    expect(labelPer100(per100)).toEqual({
      energy_kcal: 305,
      carbs_g: 55,
      sugars_g: 55,
      added_sugars_g: 45,
      protein_g: 8,
      fat_g: 6,
      sat_fat_g: 4,
      fiber_g: 0,
      sodium_mg: 125,
    });
  });

  it('outras linhas: nome sem acento, unidade convertida; a primeira repetida vale', () => {
    const map = labelPer100(per100, [
      { name_pt: 'Cálcio', amount: 300, unit: 'mg' },
      { name_pt: 'CÁLCIO', amount: 999, unit: 'mg' },
      { name_pt: 'Vitamina A', amount: 0.45, unit: 'mg' },
      { name_pt: 'Vitamina D', amount: 2.5, unit: 'mcg' },
      { name_pt: 'Vitamina B12 (cobalamina)', amount: 0.6, unit: 'μg' },
      { name_pt: 'Vitamina B1', amount: 0.3, unit: 'mg' },
      { name_pt: 'Gorduras poli-insaturadas', amount: 1.2, unit: 'g' },
      { name_pt: 'Selênio', amount: 0.03, unit: 'mg' },
      { name_pt: 'Ácido fólico', amount: 60, unit: 'µg' },
      { name_pt: 'Vitamina E', amount: 10, unit: 'UI' },
      { name_pt: 'Lactose', amount: 4, unit: 'g' },
    ]);
    expect(map).toMatchObject({
      calcium_mg: 300,
      vit_a_rae_ug: 450,
      vit_d_ug: 2.5,
      vit_b12_ug: 0.6,
      thiamin_mg: 0.3,
      poly_fat_g: 1.2,
      selenium_ug: 30,
    });
    expect(map.folate_dfe_ug).toBeUndefined();
    expect(map.vit_e_mg).toBeUndefined();
  });

  it('linha com valor inválido não entra', () => {
    expect(labelOtherNutrient({ name_pt: 'Ferro', amount: -1, unit: 'mg' })).toBeNull();
    expect(labelOtherNutrient({ name_pt: 'Ferro', amount: Number.NaN, unit: 'mg' })).toBeNull();
    expect(labelOtherNutrient({ name_pt: 'Ferro', amount: 2, unit: 'ug' })).toEqual({
      code: 'iron_mg',
      value: 0.002,
    });
    expect(labelOtherNutrient({ name_pt: 'Colesterol', amount: 0.01, unit: 'g' })).toEqual({
      code: 'cholesterol_mg',
      value: 10,
    });
  });
});

describe('conferência das calorias do rótulo (§7.5: 4P + 4C + 9G ≈ kcal, ±20%)', () => {
  it('bate dentro de ±20% das kcal declaradas', () => {
    // 4×8 + 4×55 + 9×6 = 306
    expect(checkDeclaredEnergy({ energy_kcal: 305, protein_g: 8, carbs_g: 55, fat_g: 6 })).toEqual({
      declaredKcal: 305,
      computedKcal: 306,
      ok: true,
    });
    // limite exato: 100 declaradas × 1,2 = 120 calculadas
    expect(checkDeclaredEnergy({ energy_kcal: 100, protein_g: 0, carbs_g: 30, fat_g: 0 }).ok).toBe(
      true,
    );
    expect(
      checkDeclaredEnergy({ energy_kcal: 100, protein_g: 0, carbs_g: 30.25, fat_g: 0 }).ok,
    ).toBe(false);
  });

  it('não bate: valores de porção trocados com os de 100 g, por exemplo', () => {
    // 4×10 + 4×30 + 9×10 = 250 contra 100 declaradas
    const check = checkDeclaredEnergy({ energy_kcal: 100, protein_g: 10, carbs_g: 30, fat_g: 10 });
    expect(check).toEqual({ declaredKcal: 100, computedKcal: 250, ok: false });
  });

  it(`produtos quase sem calorias: folga mínima de ${ENERGY_CHECK.minKcal} kcal`, () => {
    expect(checkDeclaredEnergy({ energy_kcal: 0, protein_g: 0, carbs_g: 2, fat_g: 0 }).ok).toBe(
      true,
    );
    expect(checkDeclaredEnergy({ energy_kcal: 0, protein_g: 0, carbs_g: 3, fat_g: 0 }).ok).toBe(
      false,
    );
  });

  it('alimento do banco: precisa de kcal, proteína, carboidrato e gordura', () => {
    expect(energyCheckFor({ energy_kcal: 720, fat_g: 80 })).toBeNull();
    expect(energyCheckFor({ energy_kcal: 58, protein_g: 3.1, carbs_g: 4.6, fat_g: 3 })).toEqual({
      declaredKcal: 58,
      computedKcal: 57.8,
      ok: true,
    });
  });
});
