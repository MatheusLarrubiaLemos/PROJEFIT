/**
 * Rascunho da receita em edição (Fase 9). Os ingredientes guardam os valores por 100 g/mL, para
 * a quantidade poder mudar; ao salvar, viram a cópia dos nutrientes da quantidade usada.
 */
import { create } from 'zustand';

import { rescaleNutrients } from '@/core/diary';
import type { NutrientMap } from '@/core/nutrients';
import { scaleNutrients } from '@/core/portion';
import { AMOUNT_RANGE, RECIPE_PORTIONS_RANGE, RECIPE_YIELD_RANGE } from '@/core/ranges';
import { newId } from '@/db/ids';
import type { RecipeWithItems, SaveRecipeInput } from '@/db/repositories/recipes';
import type { FoodRow } from '@/db/schema';
import { formatInputNumber, formatNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';

export interface DraftIngredient {
  key: string;
  foodId: string | null;
  name: string;
  brand: string | null;
  unit: 'g' | 'ml';
  source: string;
  per100: NutrientMap;
  amountText: string;
}

export interface RecipeDraft {
  id: string | null;
  name: string;
  yieldText: string;
  portionsText: string;
  items: DraftIngredient[];
}

const EMPTY: RecipeDraft = { id: null, name: '', yieldText: '', portionsText: '', items: [] };

/** Um alimento escolhido na busca → ingrediente (porção da fonte, ou 100 g). */
export function ingredientFromFood(food: FoodRow, key: string = newId()): DraftIngredient {
  return {
    key,
    foodId: food.id,
    name: food.name,
    brand: food.brand,
    unit: food.basis,
    source: food.source,
    per100: food.per100,
    amountText: formatInputNumber(food.servings[0]?.amount ?? 100),
  };
}

/** Receita gravada → rascunho para editar (os valores por 100 vêm da cópia de cada item). */
export function draftFromRecipe(recipe: RecipeWithItems): RecipeDraft {
  return {
    id: recipe.id,
    name: recipe.name,
    yieldText: recipe.yieldG === null ? '' : formatInputNumber(recipe.yieldG),
    portionsText: recipe.portions === null ? '' : String(recipe.portions),
    items: recipe.items.map((item) => ({
      key: item.id,
      foodId: item.foodId,
      name: item.name,
      brand: item.brand,
      unit: item.unit,
      source: item.source,
      per100: rescaleNutrients(item.nutrients, item.amount, 100),
      amountText: formatInputNumber(item.amount),
    })),
  };
}

interface DraftStore extends RecipeDraft {
  reset: (draft?: RecipeDraft) => void;
  set: (patch: Partial<Pick<RecipeDraft, 'name' | 'yieldText' | 'portionsText'>>) => void;
  addFood: (food: FoodRow) => void;
  setAmount: (key: string, text: string) => void;
  remove: (key: string) => void;
}

export const useRecipeDraft = create<DraftStore>((setState) => ({
  ...EMPTY,
  reset: (draft = EMPTY) => setState({ ...draft }),
  set: (patch) => setState(patch),
  addFood: (food) => setState((s) => ({ items: [...s.items, ingredientFromFood(food)] })),
  setAmount: (key, text) =>
    setState((s) => ({
      items: s.items.map((i) => (i.key === key ? { ...i, amountText: text } : i)),
    })),
  remove: (key) => setState((s) => ({ items: s.items.filter((i) => i.key !== key) })),
}));

const inRange = (v: number | null, r: { min: number; max: number }) =>
  v !== null && v >= r.min && v <= r.max;
const rangeArgs = (r: { min: number; max: number }) =>
  [formatNumber(r.min, 0), formatNumber(r.max, 0)] as const;

export type DraftCheck = { ok: true; input: SaveRecipeInput } | { ok: false; error: string };

/** Confere o rascunho e monta o que vai para o banco. */
export function validateRecipeDraft(draft: RecipeDraft): DraftCheck {
  const e = t.diary.recipe.errors;
  const name = draft.name.trim();
  if (!name) return { ok: false, error: e.name };
  if (draft.items.length === 0) return { ok: false, error: e.items };
  const amounts = draft.items.map((i) => parseDecimal(i.amountText));
  if (!amounts.every((a) => inRange(a, AMOUNT_RANGE))) {
    return { ok: false, error: e.amount(...rangeArgs(AMOUNT_RANGE)) };
  }
  const yieldG = draft.yieldText.trim() ? parseDecimal(draft.yieldText) : null;
  if (draft.yieldText.trim() && !inRange(yieldG, RECIPE_YIELD_RANGE)) {
    return { ok: false, error: e.yield(...rangeArgs(RECIPE_YIELD_RANGE)) };
  }
  const portions = draft.portionsText.trim() ? parseDecimal(draft.portionsText) : null;
  if (
    draft.portionsText.trim() &&
    !(inRange(portions, RECIPE_PORTIONS_RANGE) && Number.isInteger(portions))
  ) {
    return { ok: false, error: e.portions(...rangeArgs(RECIPE_PORTIONS_RANGE)) };
  }
  return {
    ok: true,
    input: {
      ...(draft.id ? { id: draft.id } : {}),
      kind: 'recipe',
      name,
      yieldG,
      portions,
      portionLabel: t.diary.recipe.portionName,
      items: draft.items.map((i, idx) => {
        const amount = amounts[idx] as number;
        return {
          foodId: i.foodId,
          name: i.name,
          brand: i.brand,
          amount,
          unit: i.unit,
          servingLabel: null,
          nutrients: scaleNutrients(i.per100, amount),
          source: i.source,
        };
      }),
    },
  };
}
