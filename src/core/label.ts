/**
 * Rótulo de embalagem (tabela de Informação Nutricional, RDC nº 429/2020) → catálogo de
 * nutrientes, e a conferência das calorias (PLANO §7.5 e §7.9).
 */
import type { NutrientCode, NutrientMap } from './nutrients';
import { NUTRIENTS } from './nutrients';
import { KCAL_PER_GRAM, PER_GRAM, roundTo, type MassUnit } from './units';

/** Valores por 100 g ou 100 mL lidos do rótulo (`null` = a linha não está no rótulo). */
export interface LabelPer100 {
  energy_kcal: number;
  carbs_g: number;
  total_sugars_g: number | null;
  added_sugars_g: number | null;
  protein_g: number;
  fat_g: number;
  sat_fat_g: number | null;
  trans_fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
}

/** Outra linha da tabela (vitaminas, minerais…), como impressa. */
export interface LabelNutrientLine {
  name_pt: string;
  amount: number;
  unit: string;
}

/** Linhas obrigatórias da tabela → código do catálogo. */
const MAIN_FIELDS: Readonly<Record<keyof LabelPer100, NutrientCode>> = {
  energy_kcal: 'energy_kcal',
  carbs_g: 'carbs_g',
  total_sugars_g: 'sugars_g',
  added_sugars_g: 'added_sugars_g',
  protein_g: 'protein_g',
  fat_g: 'fat_g',
  sat_fat_g: 'sat_fat_g',
  trans_fat_g: 'trans_fat_g',
  fiber_g: 'fiber_g',
  sodium_mg: 'sodium_mg',
};

/**
 * Nomes (sem acento, minúsculos) das outras linhas que o catálogo conhece. Folato e ácido fólico
 * ficam de fora (o catálogo usa DFE, D-094); unidades fora de g/mg/µg (como UI) também.
 */
const OTHER_NAMES: readonly (readonly [NutrientCode, readonly string[]])[] = [
  ['calcium_mg', ['calcio']],
  ['iron_mg', ['ferro']],
  ['potassium_mg', ['potassio']],
  ['magnesium_mg', ['magnesio']],
  ['zinc_mg', ['zinco']],
  ['phosphorus_mg', ['fosforo']],
  ['copper_mg', ['cobre']],
  ['manganese_mg', ['manganes']],
  ['selenium_ug', ['selenio']],
  ['iodine_ug', ['iodo']],
  ['cholesterol_mg', ['colesterol']],
  ['mono_fat_g', ['gorduras monoinsaturadas', 'gordura monoinsaturada', 'monoinsaturadas']],
  [
    'poly_fat_g',
    [
      'gorduras poliinsaturadas',
      'gordura poliinsaturada',
      'gorduras poli insaturadas',
      'gordura poli insaturada',
      'poliinsaturadas',
      'poli insaturadas',
    ],
  ],
  ['vit_a_rae_ug', ['vitamina a']],
  ['vit_c_mg', ['vitamina c']],
  ['vit_d_ug', ['vitamina d']],
  ['vit_e_mg', ['vitamina e']],
  ['vit_k_ug', ['vitamina k']],
  ['thiamin_mg', ['vitamina b1', 'tiamina']],
  ['riboflavin_mg', ['vitamina b2', 'riboflavina']],
  ['niacin_mg', ['vitamina b3', 'vitamina pp', 'niacina']],
  ['vit_b6_mg', ['vitamina b6', 'piridoxina']],
  ['vit_b12_ug', ['vitamina b12', 'cobalamina']],
  ['pantothenic_mg', ['vitamina b5', 'acido pantotenico']],
  ['choline_mg', ['colina']],
];

/** Conversões de unidade guardam 6 casas (tira o ruído do ponto flutuante). */
const CONVERSION_DECIMALS = 6;

function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function massUnit(unit: string): MassUnit | null {
  const u = unit.trim().toLowerCase().replace('μ', 'µ');
  if (u === 'g') return 'g';
  if (u === 'mg') return 'mg';
  if (u === 'µg' || u === 'mcg' || u === 'ug') return 'µg';
  return null;
}

/** Outra linha do rótulo → código e valor na unidade do catálogo, ou `null` se não reconhecida. */
export function labelOtherNutrient(
  line: LabelNutrientLine,
): { code: NutrientCode; value: number } | null {
  const name = normalizeName(line.name_pt);
  const unit = massUnit(line.unit);
  if (!unit || !Number.isFinite(line.amount) || line.amount < 0) return null;
  const entry = OTHER_NAMES.find(([, aliases]) =>
    aliases.some((alias) => name === alias || name.startsWith(`${alias} `)),
  );
  if (!entry) return null;
  const [code] = entry;
  const target = NUTRIENTS[code].unit as MassUnit;
  return {
    code,
    value: roundTo((line.amount / PER_GRAM[unit]) * PER_GRAM[target], CONVERSION_DECIMALS),
  };
}

/**
 * Nutrientes por 100 g/mL a partir do rótulo. Linha ausente (`null`) fica ausente; as linhas
 * obrigatórias valem mais que uma repetida em "outros nutrientes".
 */
export function labelPer100(
  per100: LabelPer100,
  others: readonly LabelNutrientLine[] = [],
): NutrientMap {
  const out: NutrientMap = {};
  for (const line of others) {
    const found = labelOtherNutrient(line);
    if (found && out[found.code] === undefined) out[found.code] = found.value;
  }
  for (const [field, code] of Object.entries(MAIN_FIELDS) as [keyof LabelPer100, NutrientCode][]) {
    const value = per100[field];
    if (value !== null && Number.isFinite(value)) out[code] = value;
  }
  return out;
}

/**
 * Conferência do rótulo (§7.5): 4P + 4C + 9G ≈ kcal declaradas, com ±20%. A folga mínima de
 * 10 kcal evita alarme em produtos quase sem calorias, em que o arredondamento do rótulo pesa
 * (D-096).
 */
export const ENERGY_CHECK = { relative: 0.2, minKcal: 10 } as const;

export interface EnergyCheck {
  declaredKcal: number;
  computedKcal: number;
  ok: boolean;
}

export function checkDeclaredEnergy(values: {
  energy_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}): EnergyCheck {
  const computedKcal =
    values.protein_g * KCAL_PER_GRAM.protein +
    values.carbs_g * KCAL_PER_GRAM.carbs +
    values.fat_g * KCAL_PER_GRAM.fat;
  const tolerance = Math.max(ENERGY_CHECK.relative * values.energy_kcal, ENERGY_CHECK.minKcal);
  return {
    declaredKcal: values.energy_kcal,
    computedKcal,
    ok: Math.abs(values.energy_kcal - computedKcal) <= tolerance,
  };
}

/** A mesma conferência para um alimento do banco; `null` quando falta algum dos quatro valores. */
export function energyCheckFor(per100: NutrientMap): EnergyCheck | null {
  const { energy_kcal, protein_g, carbs_g, fat_g } = per100;
  if (
    energy_kcal === undefined ||
    protein_g === undefined ||
    carbs_g === undefined ||
    fat_g === undefined
  ) {
    return null;
  }
  return checkDeclaredEnergy({ energy_kcal, protein_g, carbs_g, fat_g });
}
