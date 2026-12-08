import { getFood } from '../repositories/foods';
import { addLogEntry, listLogByDate } from '../repositories/log';
import {
  deleteRecipe,
  getRecipe,
  listRecipes,
  recipeFoodId,
  saveRecipe,
  type RecipeItemInput,
} from '../repositories/recipes';
import { createTestDb } from '../testing/test-db';
import type { AppDb } from '../types';
import { addItemsToMeal, copyMeal, toRecipeItems } from '@/features/diary/actions';

let db: AppDb;
beforeEach(async () => {
  db = await createTestDb();
});

const item = (name: string, amount: number, kcal: number, extra = {}): RecipeItemInput => ({
  foodId: null,
  name,
  brand: null,
  amount,
  unit: 'g',
  servingLabel: null,
  nutrients: { energy_kcal: kcal, ...extra },
  source: 'quick',
});

describe('receitas e refeições salvas', () => {
  it('refeição salva: grava, lista, substitui e exclui sem criar alimento', () => {
    const saved = saveRecipe(db, {
      kind: 'meal',
      name: 'Café de sempre',
      items: [item('Pão', 50, 150), item('Café', 100, 5)],
    });
    expect(saved.items.map((i) => [i.position, i.name])).toEqual([
      [0, 'Pão'],
      [1, 'Café'],
    ]);
    expect(listRecipes(db, 'meal')).toHaveLength(1);
    expect(listRecipes(db, 'recipe')).toHaveLength(0);
    expect(getFood(db, recipeFoodId(saved.id))).toBeUndefined();

    const again = saveRecipe(db, {
      id: saved.id,
      kind: 'meal',
      name: 'Café',
      items: [item('Pão', 50, 150)],
    });
    expect(again.name).toBe('Café');
    expect(again.items).toHaveLength(1);
    expect(listRecipes(db, 'meal')).toHaveLength(1);

    // repetir a mesma refeição salva duas vezes: cada vez, itens novos no diário
    addItemsToMeal(db, again.items, '2026-12-01', 'lunch');
    addItemsToMeal(db, again.items, '2026-12-01', 'dinner');
    const logged = listLogByDate(db, '2026-12-01');
    expect(logged.map((e) => e.meal)).toEqual(['lunch', 'dinner']);
    expect(new Set(logged.map((e) => e.id)).size).toBe(2);
    expect(logged.map((e) => e.id)).not.toContain(again.items[0]?.id);

    deleteRecipe(db, saved.id);
    expect(getRecipe(db, saved.id)).toBeUndefined();
    expect(listRecipes(db, 'meal')).toHaveLength(0);
  });

  it('receita: vira alimento com valores por 100 g do peso pronto e a porção', () => {
    const r = saveRecipe(db, {
      kind: 'recipe',
      name: 'Arroz com feijão',
      // 300 g crus → 600 g prontos; o ferro só é conhecido no feijão: fica desconhecido
      items: [item('Arroz', 200, 256, { iron_mg: 0.2 }), item('Feijão', 100, 76)],
      yieldG: 600,
      portions: 4,
      portionLabel: '1 porção',
    });
    const food = getFood(db, recipeFoodId(r.id));
    expect(food?.source).toBe('recipe');
    expect(food?.per100.energy_kcal).toBeCloseTo((332 / 600) * 100);
    expect(food?.per100.iron_mg).toBeUndefined();
    expect(food?.servings).toEqual([{ label: '1 porção', amount: 150 }]);

    // sem peso pronto: soma dos ingredientes; sem porções: sem porção
    saveRecipe(db, { id: r.id, kind: 'recipe', name: 'Arroz com feijão', items: r.items });
    const updated = getFood(db, recipeFoodId(r.id));
    expect(updated?.per100.energy_kcal).toBeCloseTo((332 / 300) * 100);
    expect(updated?.servings).toEqual([]);

    deleteRecipe(db, r.id);
    expect(getFood(db, recipeFoodId(r.id))).toBeUndefined();
  });

  it('copiar refeição e adicionar itens salvos ao diário', () => {
    const base = {
      date: '2026-12-01',
      meal: 'lunch' as const,
      confidence: null,
      scanId: null,
    };
    addLogEntry(db, { ...item('Arroz', 150, 192), ...base });
    addLogEntry(db, { ...item('Ovo', 50, 73), ...base });
    addLogEntry(db, { ...item('Pão', 50, 150), ...base, meal: 'breakfast' });

    expect(
      copyMeal(db, { date: '2026-12-01', meal: 'lunch' }, { date: '2026-12-02', meal: 'dinner' }),
    ).toBe(2);
    const copied = listLogByDate(db, '2026-12-02');
    expect(copied.map((e) => [e.meal, e.name, e.nutrients.energy_kcal])).toEqual([
      ['dinner', 'Arroz', 192],
      ['dinner', 'Ovo', 73],
    ]);

    const n = addItemsToMeal(db, toRecipeItems(copied.slice(0, 1)), '2026-12-03', 'snack');
    expect(n).toBe(1);
    expect(listLogByDate(db, '2026-12-03')[0]?.meal).toBe('snack');
    expect(
      copyMeal(db, { date: '2026-11-01', meal: 'lunch' }, { date: '2026-12-03', meal: 'lunch' }),
    ).toBe(0);
  });
});
