/**
 * USDA FoodData Central (PLANO §6.4), só no servidor. Dados em domínio público (CC0); citar
 * "USDA FoodData Central". IDs de nutriente conferidos com uma resposta real da busca
 * (fixture em src/server/__tests__/fixtures/usda-quinoa.json).
 */
import { macroEnergySplit, NUTRIENTS, type NutrientCode, type NutrientMap } from '@/core/nutrients';

export const USDA_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';

/** ID de nutriente da FDC → código do catálogo (§6.4). */
export const USDA_NUTRIENT_IDS: Readonly<Record<number, NutrientCode>> = {
  1008: 'energy_kcal',
  1003: 'protein_g',
  1004: 'fat_g',
  1005: 'carbs_g',
  1079: 'fiber_g',
  2000: 'sugars_g',
  1235: 'added_sugars_g',
  1258: 'sat_fat_g',
  1257: 'trans_fat_g',
  1292: 'mono_fat_g',
  1293: 'poly_fat_g',
  1253: 'cholesterol_mg',
  1093: 'sodium_mg',
  1092: 'potassium_mg',
  1087: 'calcium_mg',
  1089: 'iron_mg',
  1090: 'magnesium_mg',
  1091: 'phosphorus_mg',
  1095: 'zinc_mg',
  1098: 'copper_mg',
  1101: 'manganese_mg',
  1103: 'selenium_ug',
  1100: 'iodine_ug',
  1106: 'vit_a_rae_ug',
  1105: 'retinol_ug',
  1162: 'vit_c_mg',
  1114: 'vit_d_ug',
  1109: 'vit_e_mg',
  1185: 'vit_k_ug',
  1165: 'thiamin_mg',
  1166: 'riboflavin_mg',
  1167: 'niacin_mg',
  1175: 'vit_b6_mg',
  1190: 'folate_dfe_ug',
  1178: 'vit_b12_ug',
  1170: 'pantothenic_mg',
  1180: 'choline_mg',
  1018: 'alcohol_g',
  1051: 'water_g',
};

/** Energia: 1008; sem ela (alimentos "Foundation"), Atwater específico (2048) e geral (2047). */
const ENERGY_FALLBACK_IDS = [2048, 2047] as const;

export interface UsdaNutrient {
  nutrientId: number;
  unitName?: string | null;
  value?: number | null;
}

export interface UsdaFood {
  fdcId: number;
  description: string;
  dataType?: string;
  foodNutrients: UsdaNutrient[];
}

/** Fator para levar um valor da unidade da FDC para a unidade do catálogo (null = incompatível). */
function unitFactor(from: string | null | undefined, to: string): number | null {
  const unit = (from ?? '').toLowerCase().replace('µ', 'u');
  const target = to.toLowerCase().replace('µ', 'u');
  if (unit === target) return 1;
  const grams: Record<string, number> = { g: 1, mg: 1e-3, ug: 1e-6 };
  const a = grams[unit];
  const b = grams[target];
  return a !== undefined && b !== undefined ? a / b : null;
}

/**
 * Nutrientes por 100 g a partir de um alimento da FDC (Foundation e SR Legacy vêm por 100 g).
 * Sem energia direta, usa 2048/2047 e, por último, calcula pelos macros (fatores do motor).
 */
export function usdaPer100(food: UsdaFood): NutrientMap {
  const out: NutrientMap = {};
  const byId = new Map(food.foodNutrients.map((n) => [n.nutrientId, n]));
  for (const [id, code] of Object.entries(USDA_NUTRIENT_IDS)) {
    const n = byId.get(Number(id));
    if (n?.value === undefined || n.value === null || !Number.isFinite(n.value)) continue;
    const factor = unitFactor(n.unitName, NUTRIENTS[code].unit);
    if (factor !== null) out[code] = n.value * factor;
  }
  if (out.energy_kcal === undefined) {
    for (const id of ENERGY_FALLBACK_IDS) {
      const value = byId.get(id)?.value;
      if (typeof value === 'number' && Number.isFinite(value)) {
        out.energy_kcal = value;
        break;
      }
    }
  }
  if (
    out.energy_kcal === undefined &&
    out.protein_g !== undefined &&
    out.carbs_g !== undefined &&
    out.fat_g !== undefined
  ) {
    // Fatores de energia do motor (src/core): P×4, C×4, G×9, álcool×7.
    out.energy_kcal = macroEnergySplit({
      protein_g: out.protein_g,
      carbs_g: out.carbs_g,
      fat_g: out.fat_g,
      alcohol_g: out.alcohol_g ?? 0,
    }).totalKcal;
  }
  return out;
}

export type UsdaSearch = (query: string) => Promise<UsdaFood[]>;

/**
 * Busca na FDC (Foundation e SR Legacy, 5 resultados). Sem chave configurada usa a DEMO_KEY,
 * bem limitada — só para desenvolvimento (§6.4).
 */
export function createUsdaSearch(
  apiKey: string | undefined,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): UsdaSearch {
  return async (query) => {
    const url = `${USDA_SEARCH_URL}?api_key=${encodeURIComponent(apiKey || 'DEMO_KEY')}`;
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, dataType: ['Foundation', 'SR Legacy'], pageSize: 5 }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`USDA ${response.status}`);
    const body = (await response.json()) as { foods?: UsdaFood[] };
    return body.foods ?? [];
  };
}
