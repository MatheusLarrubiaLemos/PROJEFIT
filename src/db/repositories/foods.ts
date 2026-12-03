import { asc, desc, eq, isNotNull } from 'drizzle-orm';

import { nowIso } from '../ids';
import { foods, type FoodRow, type NewFood } from '../schema';
import type { AppDb } from '../types';

export type FoodInput = Omit<NewFood, 'createdAt' | 'updatedAt'>;

export function getFood(db: AppDb, id: string): FoodRow | undefined {
  return db.select().from(foods).where(eq(foods.id, id)).get();
}

/**
 * Alimento com esse código de barras; havendo mais de um, o criado por último (favoritar ou
 * corrigir não muda qual abre).
 */
export function getFoodByBarcode(db: AppDb, barcode: string): FoodRow | undefined {
  return db
    .select()
    .from(foods)
    .where(eq(foods.barcode, barcode))
    .orderBy(desc(foods.createdAt), desc(foods.id))
    .get();
}

export function listFoods(db: AppDb): FoodRow[] {
  return db.select().from(foods).orderBy(asc(foods.name)).all();
}

/** Usados recentemente, do mais recente ao mais antigo (aba "Recentes" da busca, §8.5). */
export function listRecentFoods(db: AppDb, limit = 50): FoodRow[] {
  return db
    .select()
    .from(foods)
    .where(isNotNull(foods.lastUsedAt))
    .orderBy(desc(foods.lastUsedAt))
    .limit(limit)
    .all();
}

/** Favoritos em ordem alfabética (aba "Favoritos" da busca, §8.5). */
export function listFavoriteFoods(db: AppDb): FoodRow[] {
  return db.select().from(foods).where(eq(foods.isFavorite, true)).orderBy(asc(foods.name)).all();
}

/**
 * Colunas substituídas numa atualização: tudo o que descreve o alimento. Campo opcional ausente
 * vira `null` (o Drizzle omitiria chaves `undefined` e o valor antigo ficaria no banco).
 * Favorito e "usado por último" são do usuário e não entram.
 */
function replaceableColumns(input: FoodInput) {
  return {
    source: input.source,
    sourceId: input.sourceId ?? null,
    name: input.name,
    nameEn: input.nameEn ?? null,
    brand: input.brand ?? null,
    barcode: input.barcode ?? null,
    category: input.category ?? null,
    basis: input.basis ?? 'g',
    per100: input.per100,
    servings: input.servings ?? [],
    novaGroup: input.novaGroup ?? null,
    nutriscore: input.nutriscore ?? null,
    anvisaFlags: input.anvisaFlags ?? null,
    imageUrl: input.imageUrl ?? null,
  };
}

/** Insere ou substitui um alimento, preservando favorito e último uso já registrados. */
export function upsertFood(db: AppDb, input: FoodInput): FoodRow {
  const now = nowIso();
  const data = replaceableColumns(input);
  return db
    .insert(foods)
    .values({
      ...data,
      id: input.id,
      isFavorite: input.isFavorite ?? false,
      lastUsedAt: input.lastUsedAt ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({ target: foods.id, set: { ...data, updatedAt: now } })
    .returning()
    .get();
}

export function setFavorite(db: AppDb, id: string, isFavorite: boolean): void {
  db.update(foods).set({ isFavorite, updatedAt: nowIso() }).where(eq(foods.id, id)).run();
}

/** Marca o alimento como usado agora (para "Recentes"). */
export function markFoodUsed(db: AppDb, id: string, at: string = nowIso()): void {
  db.update(foods).set({ lastUsedAt: at }).where(eq(foods.id, id)).run();
}

export function deleteFood(db: AppDb, id: string): void {
  db.delete(foods).where(eq(foods.id, id)).run();
}
