/**
 * Catálogo de nutrientes (PLANO §6.1) e divisão de energia entre macronutrientes (§5.4, §9).
 *
 * `NutrientMap`: chave ausente = valor DESCONHECIDO (≠ 0). Nunca tratar desconhecido como zero.
 */
import { KCAL_PER_GRAM, assertNonNegative } from './units';

export const NUTRIENT_CODES = [
  'energy_kcal',
  'protein_g',
  'carbs_g',
  'fat_g',
  'fiber_g',
  'sugars_g',
  'added_sugars_g',
  'sat_fat_g',
  'trans_fat_g',
  'mono_fat_g',
  'poly_fat_g',
  'cholesterol_mg',
  'alcohol_g',
  'water_g',
  'sodium_mg',
  'potassium_mg',
  'calcium_mg',
  'iron_mg',
  'magnesium_mg',
  'phosphorus_mg',
  'zinc_mg',
  'copper_mg',
  'manganese_mg',
  'selenium_ug',
  'iodine_ug',
  'vit_a_rae_ug',
  'retinol_ug',
  'vit_c_mg',
  'vit_d_ug',
  'vit_e_mg',
  'vit_k_ug',
  'thiamin_mg',
  'riboflavin_mg',
  'niacin_mg',
  'vit_b6_mg',
  'folate_dfe_ug',
  'vit_b12_ug',
  'pantothenic_mg',
  'choline_mg',
] as const;

export type NutrientCode = (typeof NUTRIENT_CODES)[number];

export type NutrientMap = Partial<Record<NutrientCode, number>>;

export type NutrientUnit = 'kcal' | 'g' | 'mg' | 'µg';

/**
 * Tipo de meta:
 * - `min`: meta mínima (atingir pelo menos) — proteína, fibra, vitaminas e minerais com RDA/AI;
 * - `max`: limite máximo (ficar abaixo) — saturada, trans, açúcares adicionados, sódio;
 * - `target`: meta aproximada (nem muito abaixo, nem muito acima) — energia, carboidrato, gordura;
 * - `info`: só informativo.
 */
export type GoalType = 'min' | 'max' | 'target' | 'info';

export type NutrientGroup = 'energy' | 'macro' | 'fat_detail' | 'mineral' | 'vitamin' | 'other';

/** Metadados do nutriente; o rótulo pt-BR fica em src/i18n (`t.nutrients[code]`). */
export interface NutrientInfo {
  code: NutrientCode;
  unit: NutrientUnit;
  decimals: number;
  goalType: GoalType;
  group: NutrientGroup;
}

const n = (
  code: NutrientCode,
  unit: NutrientUnit,
  decimals: number,
  goalType: GoalType,
  group: NutrientGroup,
): NutrientInfo => ({ code, unit, decimals, goalType, group });

export const NUTRIENTS: Record<NutrientCode, NutrientInfo> = {
  energy_kcal: n('energy_kcal', 'kcal', 0, 'target', 'energy'),
  protein_g: n('protein_g', 'g', 0, 'min', 'macro'),
  carbs_g: n('carbs_g', 'g', 0, 'target', 'macro'),
  fat_g: n('fat_g', 'g', 0, 'target', 'macro'),
  fiber_g: n('fiber_g', 'g', 1, 'min', 'macro'),
  sugars_g: n('sugars_g', 'g', 1, 'info', 'macro'),
  // Proxy dos "açúcares livres" da OMS (limite < 10% da energia, §5.4).
  added_sugars_g: n('added_sugars_g', 'g', 1, 'max', 'macro'),
  sat_fat_g: n('sat_fat_g', 'g', 1, 'max', 'fat_detail'),
  trans_fat_g: n('trans_fat_g', 'g', 2, 'max', 'fat_detail'),
  mono_fat_g: n('mono_fat_g', 'g', 1, 'info', 'fat_detail'),
  poly_fat_g: n('poly_fat_g', 'g', 1, 'info', 'fat_detail'),
  cholesterol_mg: n('cholesterol_mg', 'mg', 0, 'info', 'fat_detail'),
  alcohol_g: n('alcohol_g', 'g', 1, 'info', 'other'),
  water_g: n('water_g', 'g', 0, 'info', 'other'),
  sodium_mg: n('sodium_mg', 'mg', 0, 'max', 'mineral'),
  potassium_mg: n('potassium_mg', 'mg', 0, 'min', 'mineral'),
  calcium_mg: n('calcium_mg', 'mg', 0, 'min', 'mineral'),
  iron_mg: n('iron_mg', 'mg', 1, 'min', 'mineral'),
  magnesium_mg: n('magnesium_mg', 'mg', 0, 'min', 'mineral'),
  phosphorus_mg: n('phosphorus_mg', 'mg', 0, 'min', 'mineral'),
  zinc_mg: n('zinc_mg', 'mg', 1, 'min', 'mineral'),
  copper_mg: n('copper_mg', 'mg', 2, 'min', 'mineral'),
  manganese_mg: n('manganese_mg', 'mg', 1, 'min', 'mineral'),
  selenium_ug: n('selenium_ug', 'µg', 0, 'min', 'mineral'),
  iodine_ug: n('iodine_ug', 'µg', 0, 'min', 'mineral'),
  vit_a_rae_ug: n('vit_a_rae_ug', 'µg', 0, 'min', 'vitamin'),
  retinol_ug: n('retinol_ug', 'µg', 0, 'info', 'vitamin'),
  vit_c_mg: n('vit_c_mg', 'mg', 0, 'min', 'vitamin'),
  vit_d_ug: n('vit_d_ug', 'µg', 1, 'min', 'vitamin'),
  vit_e_mg: n('vit_e_mg', 'mg', 1, 'min', 'vitamin'),
  vit_k_ug: n('vit_k_ug', 'µg', 0, 'min', 'vitamin'),
  thiamin_mg: n('thiamin_mg', 'mg', 2, 'min', 'vitamin'),
  riboflavin_mg: n('riboflavin_mg', 'mg', 2, 'min', 'vitamin'),
  niacin_mg: n('niacin_mg', 'mg', 1, 'min', 'vitamin'),
  vit_b6_mg: n('vit_b6_mg', 'mg', 2, 'min', 'vitamin'),
  folate_dfe_ug: n('folate_dfe_ug', 'µg', 0, 'min', 'vitamin'),
  vit_b12_ug: n('vit_b12_ug', 'µg', 1, 'min', 'vitamin'),
  pantothenic_mg: n('pantothenic_mg', 'mg', 1, 'min', 'vitamin'),
  choline_mg: n('choline_mg', 'mg', 0, 'min', 'vitamin'),
};

export function isNutrientCode(value: string): value is NutrientCode {
  return (NUTRIENT_CODES as readonly string[]).includes(value);
}

export interface MacroGrams {
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  alcohol_g?: number;
}

export interface MacroEnergySplit {
  kcal: { protein: number; carbs: number; fat: number; alcohol: number };
  totalKcal: number;
  /** Porcentagens da energia dos macros (0–100); todas 0 se não houver energia. */
  pct: { protein: number; carbs: number; fat: number; alcohol: number };
}

/**
 * Energia de cada macro (P×4, C×4, G×9, álcool×7) e sua fatia na pizza (§9).
 * A pizza usa a energia dos macros; o card de calorias usa a soma das kcal dos alimentos.
 */
export function macroEnergySplit(grams: MacroGrams): MacroEnergySplit {
  const alcohol = grams.alcohol_g ?? 0;
  for (const [k, v] of Object.entries({ ...grams, alcohol_g: alcohol })) assertNonNegative(v, k);
  const kcal = {
    protein: grams.protein_g * KCAL_PER_GRAM.protein,
    carbs: grams.carbs_g * KCAL_PER_GRAM.carbs,
    fat: grams.fat_g * KCAL_PER_GRAM.fat,
    alcohol: alcohol * KCAL_PER_GRAM.alcohol,
  };
  const totalKcal = kcal.protein + kcal.carbs + kcal.fat + kcal.alcohol;
  const pct = (x: number) => (totalKcal > 0 ? (x / totalKcal) * 100 : 0);
  return {
    kcal,
    totalKcal,
    pct: {
      protein: pct(kcal.protein),
      carbs: pct(kcal.carbs),
      fat: pct(kcal.fat),
      alcohol: pct(kcal.alcohol),
    },
  };
}
