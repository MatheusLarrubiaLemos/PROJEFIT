import { createSearchIndex, search, type SearchDoc, type SearchIndex } from '@/core/search';
import type { FoodRow } from '@/db/schema';

export interface FoodDoc extends SearchDoc {
  food: FoodRow;
}

/**
 * Índice da busca local (§6.6) sobre a tabela `foods` (TACO + alimentos do usuário).
 * Ficam de fora alimentos sem energia conhecida (na TACO, os 4 itens "em reavaliação").
 */
export function buildFoodIndex(foods: readonly FoodRow[]): SearchIndex<FoodDoc> {
  return createSearchIndex(
    foods
      .filter((food) => food.per100.energy_kcal !== undefined)
      .map((food) => ({
        id: food.id,
        name: food.name,
        extra: food.brand ?? undefined,
        isFavorite: food.isFavorite,
        lastUsedAt: food.lastUsedAt,
        food,
      })),
  );
}

export function searchFoods(index: SearchIndex<FoodDoc>, query: string, limit = 20): FoodRow[] {
  return search(index, query, limit).map((r) => r.doc.food);
}
