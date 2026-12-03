/**
 * Itens da tela Revisar (§7.7), sem React: quantidade (±10 g, ½× 1× 1½× 2×), troca do alimento
 * casado e totais. Os números vêm do motor (src/core/portion): por 100 × quantidade ÷ 100.
 *
 * Bebidas chegam em mL e são casadas com alimentos por 100 g: 1 mL ≈ 1 g (D-084).
 */
import type { NutrientMap } from '@/core/nutrients';
import { scaleNutrients, sumNutrients } from '@/core/portion';
import { AMOUNT_RANGE } from '@/core/ranges';
import type { BASIS, CONFIDENCE, FOOD_SOURCES, FoodRow } from '@/db/schema';
import type { AnalyzeResponse, ScannedItem } from '@/server/contract';

export type FoodSource = (typeof FOOD_SOURCES)[number];
export type Unit = (typeof BASIS)[number];
export type Confidence = (typeof CONFIDENCE)[number];

/** Um alimento que pode responder pelo item (o casado ou uma alternativa). */
export interface FoodChoice {
  source: FoodSource;
  foodId: string;
  name: string;
  per100: NutrientMap;
}

export interface ReviewItem {
  key: string;
  /** Nome em português dito pela IA (ou o nome do alimento, se adicionado à mão). */
  label: string;
  nameEn: string | null;
  amount: number;
  /** Quantidade estimada pela IA: base dos atalhos ½× 1× 1½× 2×. */
  baseAmount: number;
  unit: Unit;
  /** Medida caseira da IA ("4 colheres de sopa"); vale enquanto a quantidade não mudar. */
  portionDescription: string | null;
  confidence: Confidence | null;
  choice: FoodChoice;
  /** O casado primeiro, depois as alternativas (para trocar e voltar). */
  options: FoodChoice[];
}

/** Mesma faixa que o servidor aceita (§7.5). */
export const AMOUNT_LIMITS = AMOUNT_RANGE;
export const AMOUNT_STEP = 10;
export const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;
/** Sem porção conhecida, um alimento adicionado à mão começa com 100 g/mL. */
export const DEFAULT_ADDED_AMOUNT = 100;

export function clampAmount(amount: number): number {
  if (!Number.isFinite(amount)) return AMOUNT_LIMITS.min;
  return Math.min(AMOUNT_LIMITS.max, Math.max(AMOUNT_LIMITS.min, Math.round(amount)));
}

function itemFrom(item: ScannedItem): ReviewItem {
  const choice: FoodChoice = {
    source: item.match.source,
    foodId: item.match.foodId,
    name: item.match.name,
    per100: item.per100,
  };
  const alternatives: FoodChoice[] = item.alternatives.map((a) => ({
    source: a.source,
    foodId: a.foodId,
    name: a.name,
    per100: a.per100,
  }));
  const amount = clampAmount(item.amount);
  return {
    key: item.id,
    label: item.namePt,
    nameEn: item.nameEn || null,
    amount,
    baseAmount: amount,
    unit: item.unit,
    portionDescription: item.portionDescription || null,
    confidence: item.confidence,
    choice,
    options: [choice, ...alternatives],
  };
}

export function reviewItemsFrom(response: AnalyzeResponse): ReviewItem[] {
  return response.items.map(itemFrom);
}

/** Alimento escolhido na busca ("+ adicionar item"): começa na primeira porção conhecida. */
export function reviewItemFromFood(food: FoodRow, key: string): ReviewItem {
  const serving = food.servings[0];
  const amount = clampAmount(serving?.amount ?? DEFAULT_ADDED_AMOUNT);
  const choice: FoodChoice = {
    source: food.source,
    foodId: food.id,
    name: food.name,
    per100: food.per100,
  };
  return {
    key,
    label: food.name,
    nameEn: food.nameEn,
    amount,
    baseAmount: amount,
    unit: food.basis,
    portionDescription: serving?.label ?? null,
    confidence: null,
    choice,
    options: [choice],
  };
}

export function itemNutrients(item: Pick<ReviewItem, 'choice' | 'amount'>): NutrientMap {
  return scaleNutrients(item.choice.per100, item.amount);
}

export function reviewTotals(items: readonly ReviewItem[]): NutrientMap {
  return sumNutrients(items.map(itemNutrients));
}

export function stepAmount(item: ReviewItem, delta: number): ReviewItem {
  return { ...item, amount: clampAmount(item.amount + delta) };
}

export function setAmount(item: ReviewItem, amount: number): ReviewItem {
  return { ...item, amount: clampAmount(amount) };
}

export function multiplyAmount(item: ReviewItem, factor: number): ReviewItem {
  return { ...item, amount: clampAmount(item.baseAmount * factor) };
}

/** Atalho que corresponde à quantidade atual, se houver. */
export function activeMultiplier(item: ReviewItem): number | null {
  return MULTIPLIERS.find((m) => clampAmount(item.baseAmount * m) === item.amount) ?? null;
}

/** Troca o alimento casado; a quantidade fica. */
export function swapChoice(item: ReviewItem, foodId: string): ReviewItem {
  const next = item.options.find((o) => o.foodId === foodId);
  return next ? { ...item, choice: next } : item;
}

/** Medida caseira só enquanto a quantidade for a estimada (senão "4 colheres" mentiria). */
export function servingLabelFor(item: ReviewItem): string | null {
  return item.amount === item.baseAmount ? item.portionDescription : null;
}
