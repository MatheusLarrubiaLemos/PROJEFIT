import { recipePer100, recipePortionG, recipeYieldG } from '../recipe';

// Arroz cozido 300 g (384 kcal, ferro 0,3 mg, sem vitamina C) + feijão 200 g (152 kcal,
// ferro 2,6 mg, vitamina C 0) — TACO 3 e 561, valores das quantidades.
const ARROZ = { amount: 300, nutrients: { energy_kcal: 384, iron_mg: 0.3, protein_g: 7.5 } };
const FEIJAO = {
  amount: 200,
  nutrients: { energy_kcal: 152, iron_mg: 2.6, protein_g: 9.6, vit_c_mg: 0 },
};

describe('receitas', () => {
  it('sem rendimento informado: soma dos ingredientes (500 g)', () => {
    expect(recipeYieldG([ARROZ, FEIJAO], null)).toBe(500);
    const per100 = recipePer100([ARROZ, FEIJAO], null);
    // (384 + 152) / 500 × 100 = 107,2 kcal; ferro 2,9 / 5 = 0,58 mg
    expect(per100.energy_kcal).toBeCloseTo(107.2, 9);
    expect(per100.iron_mg).toBeCloseTo(0.58, 9);
    expect(per100.protein_g).toBeCloseTo(3.42, 9);
  });

  it('nutriente que falta em algum ingrediente fica desconhecido (não vira parcial)', () => {
    expect(recipePer100([ARROZ, FEIJAO], null).vit_c_mg).toBeUndefined();
    // ingrediente com quantidade 0 não conta
    expect(recipePer100([{ ...ARROZ, amount: 0 }, FEIJAO], 200).vit_c_mg).toBe(0);
  });

  it('com rendimento pronto (perdeu água ao cozinhar): 400 g', () => {
    expect(recipePer100([ARROZ, FEIJAO], 400).energy_kcal).toBeCloseTo(134, 9);
  });

  it('porção e validações', () => {
    expect(recipePortionG(500, 4)).toBe(125);
    expect(() => recipePortionG(500, 0)).toThrow();
    expect(() => recipeYieldG([], null)).toThrow();
  });
});
