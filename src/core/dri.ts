/**
 * Micronutrientes: DRIs por sexo e faixa etária e limites superiores (UL) com escopo (PLANO §5.5).
 *
 * Fonte: Dietary Reference Intakes (National Academies), tabelas oficiais republicadas pela
 * Health Canada ("Reference values for vitamins" e "Reference values for elements"),
 * conferidas em 02/12/2026 — ver docs/FONTES.md. RDA, exceto as marcadas como AI.
 * A faixa 14–18 só é usada para quem tem 18 anos (o app é para maiores de 18).
 * Biotina, cromo, molibdênio, flúor e cloro ficam de fora (as bases quase não trazem esses dados).
 */
import type { NutrientCode } from './nutrients';
import type { Sex } from './types';

export const DRI_BANDS = ['14-18', '19-30', '31-50', '51-70', '71+'] as const;
export type DriBand = (typeof DRI_BANDS)[number];

/** Faixa de DRI para a idade (anos completos). Abaixo de 14 não é suportado. */
export function driBandForAge(ageYears: number): DriBand {
  if (!Number.isFinite(ageYears) || ageYears < 14) {
    throw new RangeError(`Idade fora das faixas de DRI suportadas: ${ageYears}`);
  }
  if (ageYears <= 18) return '14-18';
  if (ageYears <= 30) return '19-30';
  if (ageYears <= 50) return '31-50';
  if (ageYears <= 70) return '51-70';
  return '71+';
}

export type DriNutrient = Extract<
  NutrientCode,
  | 'vit_a_rae_ug'
  | 'vit_c_mg'
  | 'vit_d_ug'
  | 'vit_e_mg'
  | 'vit_k_ug'
  | 'thiamin_mg'
  | 'riboflavin_mg'
  | 'niacin_mg'
  | 'vit_b6_mg'
  | 'folate_dfe_ug'
  | 'vit_b12_ug'
  | 'pantothenic_mg'
  | 'choline_mg'
  | 'calcium_mg'
  | 'iron_mg'
  | 'magnesium_mg'
  | 'phosphorus_mg'
  | 'potassium_mg'
  | 'sodium_mg'
  | 'zinc_mg'
  | 'copper_mg'
  | 'manganese_mg'
  | 'selenium_ug'
  | 'iodine_ug'
>;

/** Valores por faixa, na ordem de DRI_BANDS: [14–18, 19–30, 31–50, 51–70, >70]. */
type ByBand = readonly [number, number, number, number, number];

/** Nutrientes cujo valor de referência é AI (ingestão adequada), não RDA — marcados com * na §5.5. */
export const AI_NUTRIENTS: ReadonlySet<DriNutrient> = new Set<DriNutrient>([
  'vit_k_ug',
  'pantothenic_mg',
  'choline_mg',
  'potassium_mg',
  'sodium_mg',
  'manganese_mg',
]);

/** Tabelas da §5.5 (Homens e Mulheres). Niacina em mg NE; folato em µg DFE; vitamina A em µg RAE. */
export const DRI_TABLE: Record<Sex, Record<DriNutrient, ByBand>> = {
  male: {
    vit_a_rae_ug: [900, 900, 900, 900, 900],
    vit_c_mg: [75, 90, 90, 90, 90],
    vit_d_ug: [15, 15, 15, 15, 20],
    vit_e_mg: [15, 15, 15, 15, 15],
    vit_k_ug: [75, 120, 120, 120, 120],
    thiamin_mg: [1.2, 1.2, 1.2, 1.2, 1.2],
    riboflavin_mg: [1.3, 1.3, 1.3, 1.3, 1.3],
    niacin_mg: [16, 16, 16, 16, 16],
    vit_b6_mg: [1.3, 1.3, 1.3, 1.7, 1.7],
    folate_dfe_ug: [400, 400, 400, 400, 400],
    vit_b12_ug: [2.4, 2.4, 2.4, 2.4, 2.4],
    pantothenic_mg: [5, 5, 5, 5, 5],
    choline_mg: [550, 550, 550, 550, 550],
    calcium_mg: [1300, 1000, 1000, 1000, 1200],
    iron_mg: [11, 8, 8, 8, 8],
    magnesium_mg: [410, 400, 420, 420, 420],
    phosphorus_mg: [1250, 700, 700, 700, 700],
    potassium_mg: [3000, 3400, 3400, 3400, 3400],
    sodium_mg: [1500, 1500, 1500, 1500, 1500],
    zinc_mg: [11, 11, 11, 11, 11],
    copper_mg: [0.89, 0.9, 0.9, 0.9, 0.9],
    manganese_mg: [2.2, 2.3, 2.3, 2.3, 2.3],
    selenium_ug: [55, 55, 55, 55, 55],
    iodine_ug: [150, 150, 150, 150, 150],
  },
  female: {
    vit_a_rae_ug: [700, 700, 700, 700, 700],
    vit_c_mg: [65, 75, 75, 75, 75],
    vit_d_ug: [15, 15, 15, 15, 20],
    vit_e_mg: [15, 15, 15, 15, 15],
    vit_k_ug: [75, 90, 90, 90, 90],
    thiamin_mg: [1.0, 1.1, 1.1, 1.1, 1.1],
    riboflavin_mg: [1.0, 1.1, 1.1, 1.1, 1.1],
    niacin_mg: [14, 14, 14, 14, 14],
    vit_b6_mg: [1.2, 1.3, 1.3, 1.5, 1.5],
    folate_dfe_ug: [400, 400, 400, 400, 400],
    vit_b12_ug: [2.4, 2.4, 2.4, 2.4, 2.4],
    pantothenic_mg: [5, 5, 5, 5, 5],
    choline_mg: [400, 425, 425, 425, 425],
    calcium_mg: [1300, 1000, 1000, 1200, 1200],
    iron_mg: [15, 18, 18, 8, 8],
    magnesium_mg: [360, 310, 320, 320, 320],
    phosphorus_mg: [1250, 700, 700, 700, 700],
    potassium_mg: [2300, 2600, 2600, 2600, 2600],
    sodium_mg: [1500, 1500, 1500, 1500, 1500],
    zinc_mg: [9, 8, 8, 8, 8],
    copper_mg: [0.89, 0.9, 0.9, 0.9, 0.9],
    manganese_mg: [1.6, 1.8, 1.8, 1.8, 1.8],
    selenium_ug: [55, 55, 55, 55, 55],
    iodine_ug: [150, 150, 150, 150, 150],
  },
};

export const DRI_NUTRIENTS = Object.keys(DRI_TABLE.male) as DriNutrient[];

export interface DriValue {
  code: DriNutrient;
  value: number;
  kind: 'RDA' | 'AI';
}

export function driFor(sex: Sex, ageYears: number): DriValue[] {
  const idx = DRI_BANDS.indexOf(driBandForAge(ageYears));
  return DRI_NUTRIENTS.map((code) => ({
    code,
    value: DRI_TABLE[sex][code][idx],
    kind: AI_NUTRIENTS.has(code) ? 'AI' : 'RDA',
  }));
}

export function driValue(sex: Sex, ageYears: number, code: DriNutrient): number {
  return DRI_TABLE[sex][code][DRI_BANDS.indexOf(driBandForAge(ageYears))];
}

/**
 * Escopo do UL (§5.5): sobre o que o limite vale. Só os de escopo `total` e `preformed_retinol`
 * geram alerta pelo diário; os demais valem só para suplementos/sintéticos.
 */
export type UlScope =
  | 'total'
  | 'preformed_retinol'
  | 'supplements_only'
  | 'synthetic_only'
  | 'folic_acid_only'
  | 'pharmacological_only';

export interface UpperLimit {
  code: DriNutrient;
  value: number;
  scope: UlScope;
  /** Alerta pelo diário? (§5.5) */
  alertFromDiary: boolean;
  /** Nutriente do diário comparado com o UL (vitamina A → retinol, quando houver). */
  compareWith: NutrientCode;
}

interface UlRule {
  scope: UlScope;
  alertFromDiary: boolean;
  compareWith?: NutrientCode;
  /** Valor para 18 anos (entre parênteses na §5.5) e para adultos por faixa. */
  value: (band: DriBand) => number;
}

const flat =
  (adult: number, age18 = adult) =>
  (band: DriBand) =>
    band === '14-18' ? age18 : adult;

/** Tabela de UL da §5.5 (adultos; 18 anos entre parênteses). Sódio: ver `SODIUM_WHO_LIMIT_MG`. */
const UL_RULES: Partial<Record<DriNutrient, UlRule>> = {
  vit_a_rae_ug: {
    scope: 'preformed_retinol',
    alertFromDiary: true,
    compareWith: 'retinol_ug',
    value: flat(3000, 2800),
  },
  vit_c_mg: { scope: 'total', alertFromDiary: true, value: flat(2000, 1800) },
  vit_d_ug: { scope: 'total', alertFromDiary: true, value: flat(100) },
  vit_e_mg: { scope: 'supplements_only', alertFromDiary: false, value: flat(1000, 800) },
  niacin_mg: { scope: 'synthetic_only', alertFromDiary: false, value: flat(35, 30) },
  vit_b6_mg: { scope: 'total', alertFromDiary: true, value: flat(100, 80) },
  folate_dfe_ug: { scope: 'folic_acid_only', alertFromDiary: false, value: flat(1000, 800) },
  choline_mg: { scope: 'total', alertFromDiary: true, value: flat(3500, 3000) },
  calcium_mg: {
    scope: 'total',
    alertFromDiary: true,
    value: (band) => (band === '14-18' ? 3000 : band === '19-30' || band === '31-50' ? 2500 : 2000),
  },
  iron_mg: { scope: 'total', alertFromDiary: true, value: flat(45) },
  magnesium_mg: { scope: 'pharmacological_only', alertFromDiary: false, value: flat(350) },
  phosphorus_mg: {
    scope: 'total',
    alertFromDiary: true,
    value: (band) => (band === '71+' ? 3000 : 4000),
  },
  zinc_mg: { scope: 'total', alertFromDiary: true, value: flat(40, 34) },
  copper_mg: { scope: 'total', alertFromDiary: true, value: flat(10, 8) },
  manganese_mg: { scope: 'total', alertFromDiary: true, value: flat(11, 9) },
  selenium_ug: { scope: 'total', alertFromDiary: true, value: flat(400) },
  iodine_ug: { scope: 'total', alertFromDiary: true, value: flat(1100, 900) },
};

export function upperLimitsFor(ageYears: number): UpperLimit[] {
  const band = driBandForAge(ageYears);
  return (Object.keys(UL_RULES) as DriNutrient[]).map((code) => {
    const rule = UL_RULES[code] as UlRule;
    return {
      code,
      value: rule.value(band),
      scope: rule.scope,
      alertFromDiary: rule.alertFromDiary,
      compareWith: rule.compareWith ?? code,
    };
  });
}

/** Sódio: usar o limite da OMS (< 2.000 mg) e informar a CDRR (2.300 mg) — §5.4 e §5.5. */
export const SODIUM_WHO_LIMIT_MG = 2000;
export const SODIUM_CDRR_MG = 2300;

export interface UlAlert {
  code: DriNutrient;
  compareWith: NutrientCode;
  intake: number;
  limit: number;
}

/**
 * Alertas de UL a partir dos totais do dia, respeitando o escopo: nutrientes cujo UL vale só para
 * suplementos/sintéticos nunca alertam; vitamina A compara o retinol (sem retinol, sem alerta).
 * Valores desconhecidos (chave ausente) não alertam.
 */
export function ulAlerts(
  totals: Partial<Record<NutrientCode, number>>,
  ageYears: number,
): UlAlert[] {
  const alerts: UlAlert[] = [];
  for (const ul of upperLimitsFor(ageYears)) {
    if (!ul.alertFromDiary) continue;
    const intake = totals[ul.compareWith];
    if (intake === undefined) continue;
    if (intake > ul.value)
      alerts.push({ code: ul.code, compareWith: ul.compareWith, intake, limit: ul.value });
  }
  return alerts;
}
