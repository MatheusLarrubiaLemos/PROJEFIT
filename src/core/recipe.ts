/**
 * Receitas (Fase 9): ingredientes com as suas quantidades → alimento com valores por 100 g do
 * rendimento (peso final pronto). Puro.
 *
 * - Rendimento: o informado (o peso muda ao cozinhar) ou, sem ele, a soma dos ingredientes
 *   (1 mL ≈ 1 g, como na D-084).
 * - Um nutriente só entra se **todos** os ingredientes com quantidade o tiverem. Somar só os
 *   conhecidos daria um valor parcial que pareceria completo (chave ausente = desconhecido, §6.1).
 */
import { NUTRIENT_CODES, type NutrientMap } from './nutrients';
import { assertPositive } from './units';

export interface RecipeIngredient {
  /** g ou mL. */
  amount: number;
  /** Nutrientes dessa quantidade (cópia do momento em que entrou na receita). */
  nutrients: NutrientMap;
}

export function recipeYieldG(items: readonly RecipeIngredient[], yieldG: number | null): number {
  const total = yieldG ?? items.reduce((sum, i) => sum + i.amount, 0);
  assertPositive(total, 'rendimento');
  return total;
}

export function recipePer100(
  items: readonly RecipeIngredient[],
  yieldG: number | null,
): NutrientMap {
  const total = recipeYieldG(items, yieldG);
  const used = items.filter((i) => i.amount > 0);
  const out: NutrientMap = {};
  for (const code of NUTRIENT_CODES) {
    const values = used.map((i) => i.nutrients[code]);
    if (values.includes(undefined)) continue;
    const sum = (values as number[]).reduce((acc, v) => acc + v, 0);
    out[code] = (sum / total) * 100;
  }
  return out;
}

/** Tamanho de uma porção (g): o rendimento dividido pelo número de porções. */
export function recipePortionG(yieldTotalG: number, portions: number): number {
  assertPositive(portions, 'porções');
  return yieldTotalG / portions;
}
