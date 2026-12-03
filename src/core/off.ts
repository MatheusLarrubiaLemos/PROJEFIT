/**
 * Open Food Facts → catálogo de nutrientes (PLANO §6.3).
 *
 * Conferido com respostas reais (src/core/__tests__/fixtures/off):
 * - os campos `<nutriente>_100g` vêm em gramas: sódio 0,6 = 600 mg, cálcio 0,12 = 120 mg,
 *   vitamina A 0,00045 = 450 µg;
 * - a energia vem em kcal (`energy-kcal`) e em kJ (`energy-kj` e `energy`);
 * - o álcool vem em % vol, não em gramas: só o zero é aproveitado (D-094);
 * - alguns produtos só têm os valores do produto **preparado** (`<nutriente>_prepared_100g`,
 *   ex.: achocolatado com leite). Eles não são os do produto como vendido e só são lidos quando
 *   pedidos (D-095).
 */
import { NUTRIENTS, type NutrientCode, type NutrientMap } from './nutrients';
import { KJ_PER_KCAL, PER_GRAM, roundTo, SALT_PER_SODIUM } from './units';

/**
 * Nome do nutriente no Open Food Facts (sem o sufixo) → código do catálogo. Valores em gramas.
 * Energia, sódio (com a reserva do sal) e álcool têm regras próprias, em `offPer100`.
 * Folato fica de fora: o rótulo traz folato ou ácido fólico em µg, e o catálogo usa DFE (D-094).
 */
export const OFF_NUTRIENTS: Readonly<Record<string, NutrientCode>> = {
  proteins: 'protein_g',
  carbohydrates: 'carbs_g',
  fat: 'fat_g',
  fiber: 'fiber_g',
  sugars: 'sugars_g',
  'added-sugars': 'added_sugars_g',
  'saturated-fat': 'sat_fat_g',
  'trans-fat': 'trans_fat_g',
  'monounsaturated-fat': 'mono_fat_g',
  'polyunsaturated-fat': 'poly_fat_g',
  cholesterol: 'cholesterol_mg',
  potassium: 'potassium_mg',
  calcium: 'calcium_mg',
  iron: 'iron_mg',
  magnesium: 'magnesium_mg',
  phosphorus: 'phosphorus_mg',
  zinc: 'zinc_mg',
  copper: 'copper_mg',
  manganese: 'manganese_mg',
  selenium: 'selenium_ug',
  iodine: 'iodine_ug',
  'vitamin-a': 'vit_a_rae_ug',
  'vitamin-c': 'vit_c_mg',
  'vitamin-d': 'vit_d_ug',
  'vitamin-e': 'vit_e_mg',
  'vitamin-k': 'vit_k_ug',
  'vitamin-b1': 'thiamin_mg',
  'vitamin-b2': 'riboflavin_mg',
  'vitamin-pp': 'niacin_mg',
  'vitamin-b6': 'vit_b6_mg',
  'vitamin-b12': 'vit_b12_ug',
  'pantothenic-acid': 'pantothenic_mg',
};

/** Valores do produto como vendido (`_100g`) ou preparado conforme a embalagem (`_prepared_100g`). */
export type OffVariant = 'as_sold' | 'prepared';

/** Conversões de unidade guardam 6 casas: tira o ruído do ponto flutuante (0,00045 × 10⁶). */
const CONVERSION_DECIMALS = 6;

/** Número finito e ≥ 0 (o Open Food Facts às vezes manda números como texto). */
function readValue(nutriments: Readonly<Record<string, unknown>>, key: string): number | undefined {
  const raw = nutriments[key];
  const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/**
 * Nutrientes por 100 g ou 100 mL a partir do objeto `nutriments` do Open Food Facts.
 * Valor ausente fica ausente (desconhecido ≠ 0).
 */
export function offPer100(
  nutriments: Readonly<Record<string, unknown>>,
  variant: OffVariant = 'as_sold',
): NutrientMap {
  const suffix = variant === 'prepared' ? '_prepared_100g' : '_100g';
  const read = (name: string) => readValue(nutriments, `${name}${suffix}`);
  const out: NutrientMap = {};

  const kcal = read('energy-kcal');
  const kj = read('energy-kj') ?? read('energy');
  if (kcal !== undefined) out.energy_kcal = kcal;
  else if (kj !== undefined) out.energy_kcal = roundTo(kj / KJ_PER_KCAL, CONVERSION_DECIMALS);

  for (const [name, code] of Object.entries(OFF_NUTRIENTS)) {
    const grams = read(name);
    const unit = NUTRIENTS[code].unit;
    if (grams === undefined || unit === 'kcal') continue;
    out[code] = roundTo(grams * PER_GRAM[unit], CONVERSION_DECIMALS);
  }

  const sodium = read('sodium');
  const salt = read('salt');
  if (sodium !== undefined) out.sodium_mg = roundTo(sodium * PER_GRAM.mg, CONVERSION_DECIMALS);
  else if (salt !== undefined) {
    out.sodium_mg = roundTo((salt / SALT_PER_SODIUM) * PER_GRAM.mg, CONVERSION_DECIMALS);
  }

  // Álcool em % vol: só "0" equivale a 0 g.
  if (read('alcohol') === 0) out.alcohol_g = 0;
  return out;
}

export interface PackageQuantity {
  amount: number;
  basis: 'g' | 'ml';
}

const UNIT_TO_BASE: Readonly<Record<string, readonly [number, 'g' | 'ml']>> = {
  kg: [1000, 'g'],
  g: [1, 'g'],
  mg: [0.001, 'g'],
  l: [1000, 'ml'],
  dl: [100, 'ml'],
  cl: [10, 'ml'],
  ml: [1, 'ml'],
};

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIT = String.raw`(kg|g|mg|l|dl|cl|ml)\b`;
const MULTIPACK = new RegExp(String.raw`(\d+)\s*[x×]\s*${NUMBER}\s*${UNIT}`, 'i');
const SINGLE = new RegExp(String.raw`${NUMBER}\s*${UNIT}`, 'i');

/**
 * Conteúdo da embalagem (campo `quantity`): "350 g", "2 L", "33 cl", "6 x 200 ml" (1.200 mL).
 * Usa a primeira medida ("250 g (241 ml)" → 250 g). Sem medida reconhecível → null.
 */
export function parsePackageQuantity(text: string | null | undefined): PackageQuantity | null {
  if (!text) return null;
  const multi = MULTIPACK.exec(text);
  const match = multi ? [multi[2], multi[3]] : SINGLE.exec(text)?.slice(1, 3);
  if (!match?.[0] || !match[1]) return null;
  const [factor, basis] = UNIT_TO_BASE[match[1].toLowerCase()] as readonly [number, 'g' | 'ml'];
  const count = multi ? Number(multi[1]) : 1;
  const amount = roundTo(Number(match[0].replace(',', '.')) * factor * count, 3);
  return amount > 0 ? { amount, basis } : null;
}

/**
 * Base dos valores: 100 mL quando o OFF diz "100ml" ou quando a embalagem é medida em volume
 * (bebidas cadastradas "por 100 g", como refrigerantes); senão 100 g (§6.7).
 */
export function offBasis(
  nutritionDataPer: string | null | undefined,
  quantity: string | null | undefined,
): 'g' | 'ml' {
  if (nutritionDataPer?.replace(/\s/g, '').toLowerCase() === '100ml') return 'ml';
  return parsePackageQuantity(quantity)?.basis ?? 'g';
}
