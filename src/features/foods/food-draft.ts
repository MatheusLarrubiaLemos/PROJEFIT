/**
 * Rascunho do formulário de alimento (rótulo lido pela IA, cadastro à mão, correção de um
 * produto): campos de texto ↔ alimento do banco. Os números vêm do rótulo, do Open Food Facts ou
 * da pessoa; aqui só há a conferência de digitação e de faixa.
 */
import { labelPer100 } from '@/core/label';
import type { NutrientCode, NutrientMap } from '@/core/nutrients';
import {
  AMOUNT_RANGE,
  GRAMS_PER_100_MAX,
  KCAL_PER_100_RANGE,
  SODIUM_MG_PER_100_MAX,
} from '@/core/ranges';
import { roundTo } from '@/core/units';
import type { FoodRow, Serving } from '@/db/schema';
import { formatInputNumber, formatNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import type { LabelExtraction } from '@/server/contract';

/** As linhas da tabela nutricional brasileira (RDC nº 429/2020), na ordem do rótulo. */
export const FORM_NUTRIENTS = [
  'energy_kcal',
  'carbs_g',
  'sugars_g',
  'added_sugars_g',
  'protein_g',
  'fat_g',
  'sat_fat_g',
  'trans_fat_g',
  'fiber_g',
  'sodium_mg',
] as const satisfies readonly NutrientCode[];

export type FormNutrient = (typeof FORM_NUTRIENTS)[number];

/**
 * Obrigatórios num alimento novo: as calorias e os três macros (a pizza do dia). Todo rótulo
 * brasileiro traz os quatro (RDC nº 429/2020).
 */
export const REQUIRED_NUTRIENTS: readonly FormNutrient[] = [
  'energy_kcal',
  'carbs_g',
  'protein_g',
  'fat_g',
];

/**
 * Na correção, só é obrigatório o que o alimento já tinha: um produto do Open Food Facts sem
 * gordura cadastrada pode ter a marca corrigida sem que a pessoa invente esse valor.
 */
export function requiredFor(food: Pick<FoodRow, 'per100'>): FormNutrient[] {
  return REQUIRED_NUTRIENTS.filter((code) => food.per100[code] !== undefined);
}

/** Máximo por 100 g/mL (faixas do §7.5, em src/core/ranges). */
export const FORM_MAX: Readonly<Record<FormNutrient, number>> = {
  energy_kcal: KCAL_PER_100_RANGE.max,
  carbs_g: GRAMS_PER_100_MAX,
  sugars_g: GRAMS_PER_100_MAX,
  added_sugars_g: GRAMS_PER_100_MAX,
  protein_g: GRAMS_PER_100_MAX,
  fat_g: GRAMS_PER_100_MAX,
  sat_fat_g: GRAMS_PER_100_MAX,
  trans_fat_g: GRAMS_PER_100_MAX,
  fiber_g: GRAMS_PER_100_MAX,
  sodium_mg: SODIUM_MG_PER_100_MAX,
};

/** Porção: mesma faixa da quantidade no scanner. */
export const SERVING_RANGE = AMOUNT_RANGE;
export const MAX_NAME_LENGTH = 80;

/** Nome e marca vindos de fora (OFF, rótulo, rota) cabem no campo; a pessoa vê e ajusta. */
const fit = (text: string | null | undefined) => (text ?? '').trim().slice(0, MAX_NAME_LENGTH);

export interface FoodDraft {
  name: string;
  brand: string;
  basis: 'g' | 'ml';
  servingLabel: string;
  servingAmount: string;
  values: Record<FormNutrient, string>;
  /** Nutrientes fora do formulário (ex.: cálcio lido do rótulo), guardados como vieram. */
  extra: NutrientMap;
  barcode: string | null;
}

export type DraftField = 'name' | 'servingLabel' | 'servingAmount' | FormNutrient;
export type DraftErrors = Partial<Record<DraftField, string>>;

export interface ValidDraft {
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
  per100: NutrientMap;
  servings: Serving[];
  barcode: string | null;
}

const isFormNutrient = (code: string): code is FormNutrient =>
  (FORM_NUTRIENTS as readonly string[]).includes(code);

function valuesFrom(per100: NutrientMap): Record<FormNutrient, string> {
  const values = {} as Record<FormNutrient, string>;
  for (const code of FORM_NUTRIENTS) {
    const v = per100[code];
    values[code] = v === undefined ? '' : formatInputNumber(roundTo(v, 3));
  }
  return values;
}

function extraFrom(per100: NutrientMap): NutrientMap {
  const extra: NutrientMap = {};
  for (const [code, value] of Object.entries(per100) as [NutrientCode, number][]) {
    if (!isFormNutrient(code)) extra[code] = value;
  }
  return extra;
}

export function emptyDraft(
  p: { barcode?: string | null; name?: string | null; brand?: string | null } = {},
): FoodDraft {
  return {
    name: fit(p.name),
    brand: fit(p.brand),
    basis: 'g',
    servingLabel: '',
    servingAmount: '',
    values: valuesFrom({}),
    extra: {},
    barcode: p.barcode ?? null,
  };
}

/** Correção de um alimento já salvo: a primeira porção vira o campo de porção. */
export function draftFromFood(food: FoodRow): FoodDraft {
  const serving = food.servings[0];
  return {
    name: fit(food.name),
    brand: fit(food.brand),
    basis: food.basis,
    servingLabel: serving?.label ?? '',
    servingAmount: serving ? formatInputNumber(serving.amount) : '',
    values: valuesFrom(food.per100),
    extra: extraFrom(food.per100),
    barcode: food.barcode,
  };
}

/** Rótulo lido pela IA → rascunho para conferir com a embalagem. */
export function draftFromLabel(label: LabelExtraction, barcode: string | null): FoodDraft {
  const per100 = labelPer100(label.per_100, label.other_nutrients);
  const size = label.serving_size;
  const hasServing = size !== null && size >= SERVING_RANGE.min && size <= SERVING_RANGE.max;
  return {
    name: fit(label.product_name),
    brand: fit(label.brand),
    basis: label.basis,
    servingLabel: hasServing ? label.serving_description.trim() || t.barcode.serving : '',
    servingAmount: hasServing ? formatInputNumber(roundTo(size, 1)) : '',
    values: valuesFrom(per100),
    extra: extraFrom(per100),
    barcode,
  };
}

/** Confere o rascunho. Campo opcional vazio = sem dado (nunca zero). */
export function validateDraft(
  draft: FoodDraft,
  required: readonly FormNutrient[] = REQUIRED_NUTRIENTS,
): { ok: true; value: ValidDraft } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const name = draft.name.trim();
  if (!name || name.length > MAX_NAME_LENGTH) errors.name = t.foodForm.errors.name;

  const per100: NutrientMap = { ...draft.extra };
  for (const code of FORM_NUTRIENTS) {
    const text = draft.values[code].trim();
    if (text === '') {
      if (required.includes(code)) errors[code] = t.foodForm.errors.required;
      continue;
    }
    const value = parseDecimal(text);
    if (value === null) errors[code] = t.foodForm.errors.number;
    else if (value > FORM_MAX[code]) {
      errors[code] = t.foodForm.errors.range(formatNumber(FORM_MAX[code], 0));
    } else per100[code] = value;
  }

  const servings: Serving[] = [];
  const label = draft.servingLabel.trim();
  const amountText = draft.servingAmount.trim();
  if (label || amountText) {
    const amount = parseDecimal(amountText);
    if (amount === null || amount < SERVING_RANGE.min || amount > SERVING_RANGE.max) {
      errors.servingAmount = t.foodForm.errors.servingAmount;
    } else if (!label) errors.servingLabel = t.foodForm.errors.servingLabel;
    else servings.push({ label, amount });
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      brand: draft.brand.trim() || null,
      basis: draft.basis,
      per100,
      servings,
      barcode: draft.barcode,
    },
  };
}
