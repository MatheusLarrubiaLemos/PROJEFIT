import { asc, eq } from 'drizzle-orm';

import { recipePer100, recipePortionG, recipeYieldG } from '@/core/recipe';

import { newId, nowIso } from '../ids';
import { recipeItems, recipes, type RecipeItemRow, type RecipeRow } from '../schema';
import type { AppDb } from '../types';
import { deleteFood, upsertFood } from './foods';

/** Item de refeição salva ou ingrediente: a mesma forma de um item do diário. */
export type RecipeItemInput = Omit<RecipeItemRow, 'id' | 'recipeId' | 'position'>;

export interface RecipeWithItems extends RecipeRow {
  items: RecipeItemRow[];
}

/** Alimento gerado por uma receita. */
export const RECIPE_FOOD_PREFIX = 'recipe:';
export const recipeFoodId = (recipeId: string) => `${RECIPE_FOOD_PREFIX}${recipeId}`;

export function listRecipes(db: AppDb, kind: RecipeRow['kind']): RecipeWithItems[] {
  return db
    .select()
    .from(recipes)
    .where(eq(recipes.kind, kind))
    .orderBy(asc(recipes.name))
    .all()
    .map((r) => ({ ...r, items: itemsOf(db, r.id) }));
}

function itemsOf(db: AppDb, recipeId: string): RecipeItemRow[] {
  return db
    .select()
    .from(recipeItems)
    .where(eq(recipeItems.recipeId, recipeId))
    .orderBy(asc(recipeItems.position))
    .all();
}

export function getRecipe(db: AppDb, id: string): RecipeWithItems | undefined {
  const row = db.select().from(recipes).where(eq(recipes.id, id)).get();
  return row ? { ...row, items: itemsOf(db, row.id) } : undefined;
}

export interface SaveRecipeInput {
  id?: string;
  kind: RecipeRow['kind'];
  name: string;
  items: readonly RecipeItemInput[];
  /** Receita: peso pronto em g (`null` = soma dos ingredientes). */
  yieldG?: number | null;
  /** Receita: porções do rendimento. */
  portions?: number | null;
  /** Nome da porção da receita ("1 porção"), vindo do i18n. */
  portionLabel?: string;
}

/**
 * Grava (ou substitui) a refeição salva ou a receita com os itens. A receita também grava o
 * alimento `recipe:<id>` (valores por 100 g do rendimento e a porção), que aparece na busca.
 */
export function saveRecipe(db: AppDb, input: SaveRecipeInput): RecipeWithItems {
  const id = input.id ?? newId();
  const now = nowIso();
  const yieldG = input.kind === 'recipe' ? (input.yieldG ?? null) : null;
  const portions = input.kind === 'recipe' ? (input.portions ?? null) : null;
  db.transaction((tx) => {
    tx.insert(recipes)
      .values({
        id,
        kind: input.kind,
        name: input.name,
        yieldG,
        portions,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: recipes.id,
        set: { name: input.name, yieldG, portions, updatedAt: now },
      })
      .run();
    tx.delete(recipeItems).where(eq(recipeItems.recipeId, id)).run();
    input.items.forEach((item, position) =>
      tx
        .insert(recipeItems)
        .values({ ...item, id: newId(), recipeId: id, position })
        .run(),
    );
    if (input.kind === 'recipe') {
      const total = recipeYieldG(input.items, yieldG);
      upsertFood(tx, {
        id: recipeFoodId(id),
        source: 'recipe',
        name: input.name,
        basis: 'g',
        per100: recipePer100(input.items, yieldG),
        servings:
          portions && input.portionLabel
            ? [{ label: input.portionLabel, amount: recipePortionG(total, portions) }]
            : [],
      });
    }
  });
  return getRecipe(db, id) as RecipeWithItems;
}

export function deleteRecipe(db: AppDb, id: string): void {
  db.transaction((tx) => {
    tx.delete(recipeItems).where(eq(recipeItems.recipeId, id)).run();
    tx.delete(recipes).where(eq(recipes.id, id)).run();
    deleteFood(tx, recipeFoodId(id));
  });
}
