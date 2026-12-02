import { sql } from 'drizzle-orm';

import { getFood, listFavoriteFoods, listRecentFoods, setFavorite } from '@/db/repositories/foods';
import { getLogEntry, listLogByDate } from '@/db/repositories/log';
import { totalWaterMl } from '@/db/repositories/water';
import type { FoodRow } from '@/db/schema';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';

import {
  addWaterMl,
  changeFoodEntry,
  changeQuickEntry,
  copyDay,
  isQuickAdd,
  logFood,
  logQuickAdd,
  removeEntry,
  restoreEntry,
  undoLastWater,
} from '../actions';

let db: AppDb;
let pao: FoodRow;
let arroz: FoodRow;

beforeEach(async () => {
  db = await createTestDb();
  seedTaco(db);
  pao = getFood(db, 'taco:53') as FoodRow;
  arroz = getFood(db, 'taco:3') as FoodRow;
});

describe('registrar alimentos', () => {
  it('cópia congelada da porção (50 g de pão = metade dos valores por 100 g) e vai para "Recentes"', () => {
    const entry = logFood(db, { food: pao, amount: 50, meal: 'breakfast', date: '2026-12-02' });
    expect(entry).toMatchObject({
      foodId: 'taco:53',
      name: 'Pão, trigo, francês',
      amount: 50,
      unit: 'g',
      meal: 'breakfast',
      source: 'taco',
    });
    expect(entry.nutrients.energy_kcal).toBeCloseTo(150, 9);
    expect(entry.nutrients.sodium_mg).toBeCloseTo(324, 9);
    expect(entry.nutrients.vit_d_ug).toBeUndefined(); // desconhecido na TACO continua desconhecido
    expect(listRecentFoods(db).map((f) => f.id)).toEqual(['taco:53']);
    expect(getLogEntry(db, entry.id)?.id).toBe(entry.id);
  });

  it('adição rápida: sem alimento da base', () => {
    const entry = logQuickAdd(db, {
      name: 'Bolo da festa',
      nutrients: { energy_kcal: 350 },
      meal: 'snack',
      date: '2026-12-02',
    });
    expect(isQuickAdd(entry)).toBe(true);
    expect(isQuickAdd({ source: 'taco' })).toBe(false);
    expect(entry.foodId).toBeNull();
  });
});

describe('editar e excluir', () => {
  it('mudar a quantidade escala a cópia gravada; mudar a refeição move o item', () => {
    const entry = logFood(db, {
      food: arroz,
      amount: 100,
      meal: 'lunch',
      date: '2026-12-02',
      servingLabel: '1 escumadeira',
    });
    const moved = changeFoodEntry(db, entry, { amount: 100, meal: 'dinner' });
    expect(moved).toMatchObject({ meal: 'dinner', servingLabel: '1 escumadeira' });
    expect(moved?.nutrients).toEqual(entry.nutrients);
    const changed = changeFoodEntry(db, moved ?? entry, { amount: 150, meal: 'dinner' });
    expect(changed).toMatchObject({ amount: 150, meal: 'dinner', servingLabel: null });
    expect(changed?.nutrients.energy_kcal).toBeCloseTo(192, 9);
    expect(changed?.nutrients.carbs_g).toBeCloseTo(42.15, 9);
  });

  it('adição rápida: troca nome e nutrientes', () => {
    const entry = logQuickAdd(db, {
      name: 'Lanche',
      nutrients: { energy_kcal: 200 },
      meal: 'snack',
      date: '2026-12-02',
    });
    const changed = changeQuickEntry(db, entry, {
      name: 'Lanche da tarde',
      nutrients: { energy_kcal: 250, protein_g: 10 },
      meal: 'snack',
    });
    expect(changed).toMatchObject({
      name: 'Lanche da tarde',
      nutrients: { energy_kcal: 250, protein_g: 10 },
    });
  });

  it('excluir e desfazer: o item volta igual, na mesma posição; desfazer de novo não duplica', () => {
    const first = logFood(db, { food: arroz, amount: 100, meal: 'lunch', date: '2026-12-02' });
    const second = logFood(db, { food: pao, amount: 50, meal: 'lunch', date: '2026-12-02' });
    removeEntry(db, first.id);
    expect(listLogByDate(db, '2026-12-02').map((e) => e.id)).toEqual([second.id]);
    restoreEntry(db, first);
    restoreEntry(db, first); // toque duplo em "Desfazer"
    expect(listLogByDate(db, '2026-12-02')).toEqual([first, second]);
  });
});

describe('copiar de ontem', () => {
  it('copia todos os itens para as mesmas refeições, como itens novos', () => {
    const a = logFood(db, { food: pao, amount: 50, meal: 'breakfast', date: '2026-12-01' });
    logFood(db, { food: arroz, amount: 150, meal: 'lunch', date: '2026-12-01' });
    expect(copyDay(db, '2026-12-01', '2026-12-02')).toBe(2);
    const copied = listLogByDate(db, '2026-12-02');
    expect(copied.map((e) => [e.meal, e.name, e.amount])).toEqual([
      ['breakfast', 'Pão, trigo, francês', 50],
      ['lunch', 'Arroz, tipo 1, cozido', 150],
    ]);
    expect(copied[0]?.id).not.toBe(a.id);
    expect(copied[0]?.nutrients).toEqual(a.nutrients);
    expect(listLogByDate(db, '2026-12-01')).toHaveLength(2); // o dia de origem continua igual
  });

  it('cópias mantêm a ordem (inclusive depois de excluir e desfazer) e entram em "Recentes"', () => {
    const foods = ['taco:53', 'taco:3', 'taco:410', 'taco:561'].map(
      (id) => getFood(db, id) as FoodRow,
    );
    for (const food of foods) logFood(db, { food, amount: 100, meal: 'lunch', date: '2026-12-01' });
    // ninguém usou os alimentos depois do registro original: zera "usado por último"
    db.run(sql`update foods set last_used_at = null`);
    expect(copyDay(db, '2026-12-01', '2026-12-02')).toBe(4);
    const copies = listLogByDate(db, '2026-12-02');
    expect(copies.map((e) => e.foodId)).toEqual(foods.map((f) => f.id));
    expect(new Set(copies.map((e) => e.createdAt)).size).toBe(4);
    const second = copies[1] as (typeof copies)[number];
    removeEntry(db, second.id);
    restoreEntry(db, second);
    expect(listLogByDate(db, '2026-12-02').map((e) => e.id)).toEqual(copies.map((e) => e.id));
    expect(
      listRecentFoods(db)
        .map((f) => f.id)
        .sort(),
    ).toEqual(foods.map((f) => f.id).sort());
  });

  it('dia anterior vazio: nada copiado', () => {
    expect(copyDay(db, '2026-11-30', '2026-12-01')).toBe(0);
  });
});

describe('água e favoritos', () => {
  it('+250 e +500 somam; desfazer tira o último', () => {
    addWaterMl(db, '2026-12-02', 250);
    addWaterMl(db, '2026-12-02', 500);
    expect(totalWaterMl(db, '2026-12-02')).toBe(750);
    expect(undoLastWater(db, '2026-12-02')).toBe(true);
    expect(totalWaterMl(db, '2026-12-02')).toBe(250);
    expect(undoLastWater(db, '2026-12-02')).toBe(true);
    expect(undoLastWater(db, '2026-12-02')).toBe(false);
  });

  it('favoritos em ordem alfabética', () => {
    setFavorite(db, 'taco:53', true);
    setFavorite(db, 'taco:3', true);
    expect(listFavoriteFoods(db).map((f) => f.name)).toEqual([
      'Arroz, tipo 1, cozido',
      'Pão, trigo, francês',
    ]);
  });
});
