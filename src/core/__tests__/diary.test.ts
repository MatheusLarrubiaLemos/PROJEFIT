import taco from '@/data/taco.json';

import {
  calorieProgress,
  goalStatus,
  pieWithOthers,
  quickAddNutrients,
  rescaleNutrients,
  summarizeDay,
  type DiaryItem,
} from '../diary';
import type { Meal } from '../meals';
import type { NutrientMap } from '../nutrients';
import { scaleNutrients } from '../portion';

function tacoPer100(name: string): NutrientMap {
  const food = taco.foods.find((f) => f.name === name);
  if (!food) throw new Error(`não achei ${name}`);
  return food.per100 as NutrientMap;
}

const item = (id: string, meal: Meal, name: string, grams: number): DiaryItem => ({
  id,
  meal,
  name,
  foodId: `taco:${id}`,
  nutrients: scaleNutrients(tacoPer100(name), grams),
});

describe('Fase 4 — 3 alimentos em 3 refeições = cálculo manual', () => {
  // TACO por 100 g: pão francês 300 kcal, P 8, C 58,6, G 3,1, fibra 2,3, sódio 648;
  // arroz tipo 1 cozido 128 kcal, P 2,5, C 28,1, G 0,2, fibra 1,6, sódio 1;
  // peito de frango grelhado 159 kcal, P 32, C 0, G 2,5, fibra 0, sódio 50.
  const day = summarizeDay([
    item('53', 'breakfast', 'Pão, trigo, francês', 50),
    item('3', 'lunch', 'Arroz, tipo 1, cozido', 150),
    item('410', 'dinner', 'Frango, peito, sem pele, grelhado', 120),
  ]);

  it('totais: 150 + 192 + 190,8 = 532,8 kcal; P 46,15 · C 71,45 · G 4,85 g', () => {
    expect(day.kcal).toBeCloseTo(532.8, 9);
    expect(day.totals.protein_g).toBeCloseTo(4 + 3.75 + 38.4, 9);
    expect(day.totals.carbs_g).toBeCloseTo(29.3 + 42.15 + 0, 9);
    expect(day.totals.fat_g).toBeCloseTo(1.55 + 0.3 + 3, 9);
    expect(day.totals.fiber_g).toBeCloseTo(1.15 + 2.4 + 0, 9);
    expect(day.totals.sodium_mg).toBeCloseTo(324 + 1.5 + 60, 9);
  });

  it('por refeição: café 150, almoço 192, jantar 190,8, lanches vazio', () => {
    expect(day.meals.breakfast).toMatchObject({ count: 1 });
    expect(day.meals.breakfast.kcal).toBeCloseTo(150, 9);
    expect(day.meals.lunch.kcal).toBeCloseTo(192, 9);
    expect(day.meals.dinner.kcal).toBeCloseTo(190.8, 9);
    expect(day.meals.snack).toMatchObject({ count: 0, kcal: 0 });
  });

  it('pizza de macros: 184,6 + 285,8 + 43,65 = 514,05 kcal → 35,9% / 55,6% / 8,5%', () => {
    expect(day.macros.kcal.protein).toBeCloseTo(184.6, 9);
    expect(day.macros.kcal.carbs).toBeCloseTo(285.8, 9);
    expect(day.macros.kcal.fat).toBeCloseTo(43.65, 9);
    expect(day.macros.totalKcal).toBeCloseTo(514.05, 9);
    expect(day.macros.pct.protein).toBeCloseTo((184.6 / 514.05) * 100, 9);
    expect(day.macros.pct.carbs).toBeCloseTo((285.8 / 514.05) * 100, 9);
    expect(day.macros.pct.fat).toBeCloseTo((43.65 / 514.05) * 100, 9);
    expect(day.macros.pct.alcohol).toBe(0);
  });

  it('pizza de alimentos: do que tem mais kcal ao que tem menos', () => {
    expect(day.foods.map((f) => [f.name, Math.round(f.kcal * 10) / 10])).toEqual([
      ['Arroz, tipo 1, cozido', 192],
      ['Frango, peito, sem pele, grelhado', 190.8],
      ['Pão, trigo, francês', 150],
    ]);
  });

  it('calorias × meta de 2.550: restam 2.017,2 kcal', () => {
    const progress = calorieProgress(day.kcal, 2550);
    expect(progress.remainingKcal).toBeCloseTo(2017.2, 9);
    expect(progress.overKcal).toBe(0);
    expect(progress.fraction).toBeCloseTo(532.8 / 2550, 9);
  });
});

describe('resumo do dia', () => {
  it('dia vazio: tudo zero e cobertura completa', () => {
    const empty = summarizeDay([]);
    expect(empty.kcal).toBe(0);
    expect(empty.totals).toEqual({});
    expect(empty.foods).toEqual([]);
    expect(empty.macros.totalKcal).toBe(0);
    expect(empty.coverage.vit_d_ug).toBe(1);
  });

  it('o mesmo alimento em refeições diferentes soma numa fatia; adição rápida agrupa pelo nome', () => {
    const day = summarizeDay([
      { id: 'a', meal: 'lunch', name: 'Arroz', foodId: 'taco:3', nutrients: { energy_kcal: 100 } },
      { id: 'b', meal: 'dinner', name: 'Arroz', foodId: 'taco:3', nutrients: { energy_kcal: 50 } },
      { id: 'c', meal: 'snack', name: 'Bolo ', foodId: null, nutrients: { energy_kcal: 80 } },
      { id: 'd', meal: 'snack', name: 'bolo', foodId: null, nutrients: { energy_kcal: 20 } },
      { id: 'e', meal: 'snack', name: 'Café', foodId: 'x', nutrients: {} },
    ]);
    expect(day.foods.map((f) => [f.key, f.kcal])).toEqual([
      ['taco:3', 150],
      ['name:bolo', 100],
      ['x', 0],
    ]);
    // energia desconhecida num item → cobertura parcial da energia
    expect(day.coverage.energy_kcal).toBeCloseTo(4 / 5, 9);
  });

  it('empate de kcal: ordem alfabética', () => {
    const day = summarizeDay([
      { id: '1', meal: 'lunch', name: 'Uva', foodId: 'u', nutrients: { energy_kcal: 10 } },
      { id: '2', meal: 'lunch', name: 'Abacate', foodId: 'a', nutrients: { energy_kcal: 10 } },
    ]);
    expect(day.foods.map((f) => f.name)).toEqual(['Abacate', 'Uva']);
  });

  it('álcool entra na pizza com 7 kcal/g', () => {
    const day = summarizeDay([
      {
        id: '1',
        meal: 'dinner',
        name: 'Cerveja',
        foodId: 'taco:474',
        nutrients: { energy_kcal: 147, carbs_g: 11.1, alcohol_g: 12.6 },
      },
    ]);
    expect(day.macros.kcal.alcohol).toBeCloseTo(88.2, 9);
    expect(day.macros.kcal.protein).toBe(0);
  });
});

describe('pizza com no máximo 5 fatias', () => {
  const v = (value: number) => ({ value });

  it('até 5 itens: todos, do maior ao menor; zeros ficam de fora', () => {
    expect(pieWithOthers([v(1), v(5), v(0), v(3)])).toEqual({
      shown: [v(5), v(3), v(1)],
      othersValue: 0,
      othersCount: 0,
    });
    expect(pieWithOthers([v(1), v(2), v(3), v(4), v(5)]).shown).toHaveLength(5);
  });

  it('mais de 5: os 4 maiores + "Outros" com a soma do resto', () => {
    expect(pieWithOthers([v(6), v(1), v(5), v(2), v(4), v(3)])).toEqual({
      shown: [v(6), v(5), v(4), v(3)],
      othersValue: 3,
      othersCount: 2,
    });
  });
});

describe('anel de calorias', () => {
  it('acima da meta: excedente e fração > 1', () => {
    expect(calorieProgress(2800, 2550)).toEqual({
      consumedKcal: 2800,
      targetKcal: 2550,
      remainingKcal: 0,
      overKcal: 250,
      fraction: 2800 / 2550,
    });
    expect(() => calorieProgress(-1, 2000)).toThrow(RangeError);
    expect(() => calorieProgress(100, 0)).toThrow(RangeError);
  });
});

describe('adição rápida', () => {
  it('só kcal: macros ficam desconhecidos (≠ 0)', () => {
    expect(quickAddNutrients({ kcal: 250 })).toEqual({ energy_kcal: 250 });
    expect(quickAddNutrients({ kcal: 250, protein_g: null })).toEqual({ energy_kcal: 250 });
  });

  it('com macros informados (zero é um valor conhecido)', () => {
    expect(quickAddNutrients({ kcal: 300, protein_g: 20, carbs_g: 0, fat_g: 10 })).toEqual({
      energy_kcal: 300,
      protein_g: 20,
      carbs_g: 0,
      fat_g: 10,
    });
    expect(() => quickAddNutrients({ kcal: -5 })).toThrow(RangeError);
    expect(() => quickAddNutrients({ kcal: 5, fat_g: -1 })).toThrow(RangeError);
  });
});

describe('mudar a quantidade de um item', () => {
  it('escala a cópia gravada; desconhecido continua desconhecido', () => {
    expect(rescaleNutrients({ energy_kcal: 150, protein_g: 4 }, 50, 75)).toEqual({
      energy_kcal: 225,
      protein_g: 6,
    });
    expect(() => rescaleNutrients({}, 0, 10)).toThrow(RangeError);
    expect(() => rescaleNutrients({}, 10, 0)).toThrow(RangeError);
  });
});

describe('estado diante da meta', () => {
  it('meta mínima (fibra): abaixo × adequado', () => {
    expect(goalStatus(20, { kind: 'min', value: 25 })).toBe('below');
    expect(goalStatus(25, { kind: 'min', value: 25 })).toBe('adequate');
  });

  it('limite (sódio < 2.000 mg): adequado até o limite, acima depois', () => {
    expect(goalStatus(2000, { kind: 'max', value: 2000 })).toBe('adequate');
    expect(goalStatus(2000.5, { kind: 'max', value: 2000 })).toBe('above_limit');
    expect(() => goalStatus(-1, { kind: 'max', value: 2000 })).toThrow(RangeError);
  });
});
