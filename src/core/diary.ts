/**
 * Diário do dia (PLANO §8.3 e §9): totais, calorias × meta, pizzas, adição rápida e estado dos
 * destaques. Puro.
 *
 * - O card de calorias usa a soma das kcal dos alimentos; a pizza de macros usa a energia dos
 *   macros (P×4, C×4, G×9, álcool×7) — §5.4. Os dois podem diferir um pouco.
 * - Chave ausente = desconhecido (≠ 0); a cobertura mostra quando faltar dado (§6.1).
 */
import { MEALS, type Meal } from './meals';
import {
  macroEnergySplit,
  NUTRIENT_CODES,
  type MacroEnergySplit,
  type NutrientMap,
} from './nutrients';
import { sumNutrients, totalsWithCoverage, type TotalsWithCoverage } from './portion';
import { assertNonNegative, assertPositive } from './units';

/** Item do diário com a cópia congelada dos nutrientes da porção (§4). */
export interface DiaryItem {
  id: string;
  meal: Meal;
  name: string;
  /** `null` na adição rápida (sem alimento da base). */
  foodId: string | null;
  nutrients: NutrientMap;
}

export interface MealSummary {
  meal: Meal;
  /** Soma das kcal conhecidas dos itens. */
  kcal: number;
  count: number;
  totals: NutrientMap;
}

/** Um alimento no dia, somando todas as vezes em que aparece. */
export interface FoodShare {
  /** `foodId`, ou o nome (minúsculo) para itens sem alimento da base. */
  key: string;
  name: string;
  kcal: number;
}

export interface DaySummary extends TotalsWithCoverage {
  /** Soma das kcal dos alimentos (card de calorias). */
  kcal: number;
  meals: Record<Meal, MealSummary>;
  /** Energia dos macros (pizza de macros). */
  macros: MacroEnergySplit;
  /** Alimentos do que tem mais kcal ao que tem menos (pizza de alimentos). */
  foods: FoodShare[];
}

const kcalOf = (n: NutrientMap): number => n.energy_kcal ?? 0;

/** Chave de um alimento no dia: o `foodId`, ou o nome (minúsculo) na adição rápida. */
export function foodKeyOf(item: Pick<DiaryItem, 'foodId' | 'name'>): string {
  return item.foodId ?? `name:${item.name.trim().toLowerCase()}`;
}

export function summarizeDay(items: readonly DiaryItem[]): DaySummary {
  const { totals, coverage } = totalsWithCoverage(items.map((i) => i.nutrients));

  const meals = {} as Record<Meal, MealSummary>;
  for (const meal of MEALS) {
    const mine = items.filter((i) => i.meal === meal).map((i) => i.nutrients);
    const mealTotals = sumNutrients(mine);
    meals[meal] = { meal, kcal: kcalOf(mealTotals), count: mine.length, totals: mealTotals };
  }

  const byFood = new Map<string, FoodShare>();
  for (const item of items) {
    const key = foodKeyOf(item);
    const share = byFood.get(key);
    if (share) share.kcal += kcalOf(item.nutrients);
    else byFood.set(key, { key, name: item.name, kcal: kcalOf(item.nutrients) });
  }
  const foods = [...byFood.values()].sort(
    (a, b) => b.kcal - a.kcal || a.name.localeCompare(b.name, 'pt-BR'),
  );

  return {
    totals,
    coverage,
    kcal: kcalOf(totals),
    meals,
    macros: macroEnergySplit({
      protein_g: totals.protein_g ?? 0,
      carbs_g: totals.carbs_g ?? 0,
      fat_g: totals.fat_g ?? 0,
      alcohol_g: totals.alcohol_g ?? 0,
    }),
    foods,
  };
}

/**
 * No máximo `max` fatias por pizza (§9): com até `max` itens, todos aparecem; acima disso, os
 * `max − 1` maiores e o resto somado em "Outros". Itens sem valor ficam de fora.
 */
export function pieWithOthers<T extends { value: number }>(
  items: readonly T[],
  max = 5,
): { shown: T[]; othersValue: number; othersCount: number } {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length <= max) return { shown: sorted, othersValue: 0, othersCount: 0 };
  const shown = sorted.slice(0, max - 1);
  const rest = sorted.slice(max - 1);
  return {
    shown,
    othersValue: rest.reduce((sum, i) => sum + i.value, 0),
    othersCount: rest.length,
  };
}

export interface CalorieProgress {
  consumedKcal: number;
  targetKcal: number;
  /** Quanto falta para a meta (0 se passou). */
  remainingKcal: number;
  /** Quanto passou da meta (0 se não passou). */
  overKcal: number;
  /** Consumido ÷ meta (pode passar de 1). */
  fraction: number;
}

/** Anel de calorias (§9 CalorieRing): consumido × meta, "restam X" ou "X acima". */
export function calorieProgress(consumedKcal: number, targetKcal: number): CalorieProgress {
  assertNonNegative(consumedKcal, 'kcal consumidas');
  assertPositive(targetKcal, 'meta de kcal');
  return {
    consumedKcal,
    targetKcal,
    remainingKcal: Math.max(0, targetKcal - consumedKcal),
    overKcal: Math.max(0, consumedKcal - targetKcal),
    fraction: consumedKcal / targetKcal,
  };
}

export interface QuickAddInput {
  kcal: number;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
}

/** Adição rápida (§8.3): só as kcal são obrigatórias; macro não informado fica desconhecido. */
export function quickAddNutrients(input: QuickAddInput): NutrientMap {
  assertNonNegative(input.kcal, 'kcal');
  const out: NutrientMap = { energy_kcal: input.kcal };
  for (const code of ['protein_g', 'carbs_g', 'fat_g'] as const) {
    const value = input[code];
    if (value !== undefined && value !== null) {
      assertNonNegative(value, code);
      out[code] = value;
    }
  }
  return out;
}

/**
 * Nova quantidade de um item já registrado: escala a cópia gravada, proporcionalmente. O
 * histórico não depende do alimento, que pode ter mudado depois (§4).
 */
export function rescaleNutrients(
  nutrients: NutrientMap,
  fromAmount: number,
  toAmount: number,
): NutrientMap {
  assertPositive(fromAmount, 'quantidade anterior');
  assertPositive(toAmount, 'quantidade');
  const factor = toAmount / fromAmount;
  const out: NutrientMap = {};
  for (const code of NUTRIENT_CODES) {
    const value = nutrients[code];
    if (value !== undefined) out[code] = value * factor;
  }
  return out;
}

export type GoalStatus = 'below' | 'adequate' | 'above_limit';

/**
 * Estado de um total diante da meta (§8.3 e §8.7): meta mínima → abaixo/adequado; limite →
 * adequado/acima do limite (passar do limite, não chegar nele).
 */
export function goalStatus(
  value: number,
  goal: { kind: 'min' | 'max'; value: number },
): GoalStatus {
  assertNonNegative(value, 'valor');
  if (goal.kind === 'min') return value >= goal.value - 1e-9 ? 'adequate' : 'below';
  return value > goal.value + 1e-9 ? 'above_limit' : 'adequate';
}
