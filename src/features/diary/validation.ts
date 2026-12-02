/**
 * Validação dos campos do diário (sanidade da digitação, não números de saúde).
 */
import { quickAddNutrients } from '@/core/diary';
import type { NutrientMap } from '@/core/nutrients';
import { parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';

/** Quantidade em g ou mL. */
export const AMOUNT_RANGE = { min: 1, max: 5000 } as const;
export const KCAL_RANGE = { min: 0, max: 10000 } as const;
export const MACRO_RANGE = { min: 0, max: 1000 } as const;

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/** Quantidade digitada → número, ou `null` se inválida. */
export function parseAmount(text: string): number | null {
  const v = parseDecimal(text);
  return v !== null && inRange(v, AMOUNT_RANGE) ? v : null;
}

export interface QuickAddValues {
  name: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}

export type QuickAddField = keyof QuickAddValues;

export type QuickAddResult =
  | { ok: true; name: string; nutrients: NutrientMap }
  | { ok: false; errors: Partial<Record<QuickAddField, string>> };

/** Adição rápida: kcal obrigatória; macros opcionais (em branco = sem dado, não zero). */
export function validateQuickAdd(values: QuickAddValues): QuickAddResult {
  const errors: Partial<Record<QuickAddField, string>> = {};
  const kcal = parseDecimal(values.kcal);
  if (kcal === null || !inRange(kcal, KCAL_RANGE)) errors.kcal = t.diary.errors.kcal;
  const macro = (field: 'protein' | 'carbs' | 'fat'): number | null => {
    if (values[field].trim() === '') return null;
    const v = parseDecimal(values[field]);
    if (v === null || !inRange(v, MACRO_RANGE)) {
      errors[field] = t.diary.errors.macro;
      return null;
    }
    return v;
  };
  const protein = macro('protein');
  const carbs = macro('carbs');
  const fat = macro('fat');
  if (kcal === null || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    name: values.name.trim() || t.diary.quickNameDefault,
    nutrients: quickAddNutrients({ kcal, protein_g: protein, carbs_g: carbs, fat_g: fat }),
  };
}
