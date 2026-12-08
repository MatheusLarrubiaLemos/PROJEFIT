/**
 * Escritas do diário (§8.3). Funções síncronas sobre o banco, sem React: as telas chamam via
 * `mutate(db, …)` para avisar quem está mostrando os dados.
 */
import { rescaleNutrients } from '@/core/diary';
import type { Meal } from '@/core/meals';
import type { NutrientMap } from '@/core/nutrients';
import { scaleNutrients } from '@/core/portion';
import type { IsoDate } from '@/core/types';
import { markFoodUsed } from '@/db/repositories/foods';
import type { RecipeItemInput } from '@/db/repositories/recipes';
import {
  addLogEntry,
  deleteLogEntry,
  listLogByDate,
  restoreLogEntry,
  updateLogEntry,
} from '@/db/repositories/log';
import { addWater, deleteWater, listWaterByDate } from '@/db/repositories/water';
import type { FoodRow, LogEntry, WaterEntry } from '@/db/schema';
import type { AppDb } from '@/db/types';

/** Origem dos itens da adição rápida (sem alimento da base). */
export const QUICK_ADD_SOURCE = 'quick';

/** Registra uma porção de um alimento da base, com a cópia congelada dos nutrientes (§4). */
export function logFood(
  db: AppDb,
  p: { food: FoodRow; amount: number; meal: Meal; date: IsoDate; servingLabel?: string | null },
): LogEntry {
  return db.transaction((tx) => {
    const entry = addLogEntry(tx, {
      date: p.date,
      meal: p.meal,
      foodId: p.food.id,
      name: p.food.name,
      brand: p.food.brand,
      amount: p.amount,
      unit: p.food.basis,
      servingLabel: p.servingLabel ?? null,
      nutrients: scaleNutrients(p.food.per100, p.amount),
      source: p.food.source,
      confidence: null,
      scanId: null,
    });
    markFoodUsed(tx, p.food.id);
    return entry;
  });
}

/** Adição rápida (§8.3): só kcal (e macros, se informados), sem alimento da base. */
export function logQuickAdd(
  db: AppDb,
  p: { name: string; nutrients: NutrientMap; meal: Meal; date: IsoDate },
): LogEntry {
  return addLogEntry(db, {
    date: p.date,
    meal: p.meal,
    foodId: null,
    name: p.name,
    brand: null,
    amount: 1,
    unit: 'g',
    servingLabel: null,
    nutrients: p.nutrients,
    source: QUICK_ADD_SOURCE,
    confidence: null,
    scanId: null,
  });
}

export const isQuickAdd = (entry: Pick<LogEntry, 'source'>): boolean =>
  entry.source === QUICK_ADD_SOURCE;

/**
 * Muda a quantidade (escalando a cópia gravada) e/ou a refeição de um item. Com outra quantidade,
 * o rótulo da porção ("1 unidade") deixa de valer.
 */
export function changeFoodEntry(
  db: AppDb,
  entry: LogEntry,
  change: { amount: number; meal: Meal },
): LogEntry | undefined {
  const sameAmount = change.amount === entry.amount;
  return updateLogEntry(db, entry.id, {
    meal: change.meal,
    amount: change.amount,
    servingLabel: sameAmount ? entry.servingLabel : null,
    nutrients: sameAmount
      ? entry.nutrients
      : rescaleNutrients(entry.nutrients, entry.amount, change.amount),
  });
}

/** Troca nome, nutrientes e refeição de um item da adição rápida. */
export function changeQuickEntry(
  db: AppDb,
  entry: LogEntry,
  change: { name: string; nutrients: NutrientMap; meal: Meal },
): LogEntry | undefined {
  return updateLogEntry(db, entry.id, change);
}

export function removeEntry(db: AppDb, id: string): void {
  deleteLogEntry(db, id);
}

/** Desfaz uma exclusão: o item volta igual, no mesmo lugar da lista (toque duplo não duplica). */
export function restoreEntry(db: AppDb, entry: LogEntry): void {
  restoreLogEntry(db, entry);
}

/** Itens do diário → itens de refeição salva (mesma cópia dos nutrientes). */
export function toRecipeItems(entries: readonly LogEntry[]): RecipeItemInput[] {
  return entries.map((e) => ({
    foodId: e.foodId,
    name: e.name,
    brand: e.brand,
    amount: e.amount,
    unit: e.unit,
    servingLabel: e.servingLabel,
    nutrients: e.nutrients,
    source: e.source,
  }));
}

/** Adiciona itens (refeição salva ou cópia de outra refeição) a uma refeição do dia. */
export function addItemsToMeal(
  db: AppDb,
  items: readonly RecipeItemInput[],
  date: IsoDate,
  meal: Meal,
): number {
  const base = Date.now();
  db.transaction((tx) => {
    items.forEach((item, i) => {
      // Campos um a um: um item de refeição salva traz `id`/`recipeId`, que não podem ir junto
      // (o item do diário precisa de um id novo a cada vez).
      addLogEntry(tx, {
        foodId: item.foodId,
        name: item.name,
        brand: item.brand,
        amount: item.amount,
        unit: item.unit,
        servingLabel: item.servingLabel,
        nutrients: item.nutrients,
        source: item.source,
        createdAt: new Date(base + i).toISOString(),
        date,
        meal,
        confidence: null,
        scanId: null,
      });
      if (item.foodId) markFoodUsed(tx, item.foodId);
    });
  });
  return items.length;
}

/** "Copiar refeição": os itens de uma refeição de outro dia vão para a refeição escolhida. */
export function copyMeal(
  db: AppDb,
  from: { date: IsoDate; meal: Meal },
  to: { date: IsoDate; meal: Meal },
): number {
  const entries = listLogByDate(db, from.date).filter((e) => e.meal === from.meal);
  return addItemsToMeal(db, toRecipeItems(entries), to.date, to.meal);
}

/**
 * Copia os itens de um dia para outro, nas mesmas refeições (§8.3 "Copiar de ontem"). Cada cópia
 * é um item novo, com os mesmos nutrientes. Devolve quantos itens foram copiados.
 */
export function copyDay(db: AppDb, from: IsoDate, to: IsoDate): number {
  const entries = listLogByDate(db, from);
  const base = Date.now();
  db.transaction((tx) => {
    entries.forEach((e, i) => {
      addLogEntry(tx, {
        createdAt: new Date(base + i).toISOString(),
        date: to,
        meal: e.meal,
        foodId: e.foodId,
        name: e.name,
        brand: e.brand,
        amount: e.amount,
        unit: e.unit,
        servingLabel: e.servingLabel,
        nutrients: e.nutrients,
        source: e.source,
        confidence: e.confidence,
        scanId: null,
      });
      if (e.foodId) markFoodUsed(tx, e.foodId);
    });
  });
  return entries.length;
}

export function addWaterMl(db: AppDb, date: IsoDate, ml: number): WaterEntry {
  return addWater(db, date, ml);
}

/** Desfaz o último copo de água do dia. Devolve `false` se não havia nenhum. */
export function undoLastWater(db: AppDb, date: IsoDate): boolean {
  const last = listWaterByDate(db, date).at(-1);
  if (!last) return false;
  deleteWater(db, last.id);
  return true;
}
