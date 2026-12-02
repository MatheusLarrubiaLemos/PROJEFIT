/**
 * Gasto energético de manutenção (PLANO §5.2).
 *
 * Fontes:
 * - National Academies (2023), Dietary Reference Intakes for Energy — equações de EER
 *   (água duplamente marcada), republicadas pela Health Canada ("Equations to estimate energy
 *   requirement", conferidas em 02/12/2026; ver docs/FONTES.md).
 * - Mifflin MD et al., Am J Clin Nutr 1990;51:241–7 (equação Mifflin-St Jeor).
 */
import type { ActivityLevel, EnergyMethod, Sex } from './types';
import { assertPositive } from './units';

/** Coeficientes da EER: a + b·idade + c·altura(cm) + d·peso(kg). */
export interface EerCoefficients {
  a: number;
  b: number;
  c: number;
  d: number;
}

/** Adultos ≥ 19 anos (NASEM 2023 / Health Canada). */
export const EER_ADULT: Record<Sex, Record<ActivityLevel, EerCoefficients>> = {
  male: {
    inactive: { a: 753.07, b: -10.83, c: 6.5, d: 14.1 },
    low_active: { a: 581.47, b: -10.83, c: 8.3, d: 14.94 },
    active: { a: 1004.82, b: -10.83, c: 6.52, d: 15.91 },
    very_active: { a: -517.88, b: -10.83, c: 15.61, d: 19.11 },
  },
  female: {
    inactive: { a: 584.9, b: -7.01, c: 5.72, d: 11.71 },
    low_active: { a: 575.77, b: -7.01, c: 6.6, d: 12.14 },
    active: { a: 710.25, b: -7.01, c: 6.54, d: 12.34 },
    very_active: { a: 511.83, b: -7.01, c: 9.07, d: 12.56 },
  },
};

/** Faixa 14 a < 19 anos (no app, só quem tem 18), com +20 kcal de deposição de energia. */
export const EER_14_TO_18: Record<Sex, Record<ActivityLevel, EerCoefficients>> = {
  male: {
    inactive: { a: -447.51, b: 3.68, c: 13.01, d: 13.15 },
    low_active: { a: 19.12, b: 3.68, c: 8.62, d: 20.28 },
    active: { a: -388.19, b: 3.68, c: 12.66, d: 20.46 },
    very_active: { a: -671.75, b: 3.68, c: 15.38, d: 23.25 },
  },
  female: {
    inactive: { a: 55.59, b: -22.25, c: 8.43, d: 17.07 },
    low_active: { a: -297.54, b: -22.25, c: 12.77, d: 14.73 },
    active: { a: -189.55, b: -22.25, c: 11.74, d: 18.34 },
    very_active: { a: -709.59, b: -22.25, c: 18.22, d: 14.25 },
  },
};

export const EER_14_TO_18_DEPOSITION_KCAL = 20;

/** Faixas de PAL de adultos (§5.2). Nomes e textos de apoio da tela ficam em src/i18n. */
export const ACTIVITY_PAL: Record<ActivityLevel, { palMin: number; palMax: number }> = {
  inactive: { palMin: 1.0, palMax: 1.53 },
  low_active: { palMin: 1.53, palMax: 1.68 },
  active: { palMin: 1.68, palMax: 1.85 },
  very_active: { palMin: 1.85, palMax: 2.5 },
};

export interface BodyInput {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
}

function assertBody({ ageYears, heightCm, weightKg }: BodyInput): void {
  assertPositive(ageYears, 'idade');
  assertPositive(heightCm, 'altura');
  assertPositive(weightKg, 'peso');
}

export interface EerEquation {
  coefficients: EerCoefficients;
  /** +20 kcal de deposição de energia na faixa 14–18; 0 nos adultos. */
  depositionKcal: number;
  /** `true` na faixa 14–18 (no app, quem tem 18 anos). */
  teen: boolean;
}

/** Equação de EER que vale para a idade (a tela "ver a fórmula" mostra a mesma). */
export function eerEquation(sex: Sex, ageYears: number, activity: ActivityLevel): EerEquation {
  if (ageYears < 14) throw new RangeError('EER: faixa etária não suportada (< 14 anos)');
  if (ageYears < 19) {
    return {
      coefficients: EER_14_TO_18[sex][activity],
      depositionKcal: EER_14_TO_18_DEPOSITION_KCAL,
      teen: true,
    };
  }
  return { coefficients: EER_ADULT[sex][activity], depositionKcal: 0, teen: false };
}

/** EER 2023 (kcal/dia). Idade < 14 não é suportada (o app é para maiores de 18). */
export function eer2023(input: BodyInput & { activity: ActivityLevel }): number {
  assertBody(input);
  const { sex, ageYears, heightCm, weightKg, activity } = input;
  const { coefficients: k, depositionKcal } = eerEquation(sex, ageYears, activity);
  return k.a + k.b * ageYears + k.c * heightCm + k.d * weightKg + depositionKcal;
}

/** Taxa metabólica basal de Mifflin-St Jeor: 10·peso + 6,25·altura − 5·idade + 5 (H) ou − 161 (M). */
export function mifflinBmr(input: BodyInput): number {
  assertBody(input);
  const { sex, ageYears, heightCm, weightKg } = input;
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161);
}

/** Fatores de atividade para Mifflin (§5.2). */
export const MIFFLIN_ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  inactive: 1.2,
  low_active: 1.375,
  active: 1.55,
  very_active: 1.725,
};

export function mifflinMaintenance(input: BodyInput & { activity: ActivityLevel }): number {
  return mifflinBmr(input) * MIFFLIN_ACTIVITY_FACTORS[input.activity];
}

export interface MaintenanceResult {
  kcal: number;
  source: EnergyMethod | 'override';
}

/**
 * Gasto de manutenção: a calibração aceita pelo usuário (§5.7) substitui a fórmula;
 * senão EER 2023 (padrão) ou Mifflin × fator.
 */
export function maintenanceKcal(
  input: BodyInput & {
    activity: ActivityLevel;
    method: EnergyMethod;
    overrideKcal?: number | null;
  },
): MaintenanceResult {
  if (input.overrideKcal != null) {
    assertPositive(input.overrideKcal, 'gasto calibrado');
    return { kcal: input.overrideKcal, source: 'override' };
  }
  if (input.method === 'mifflin') return { kcal: mifflinMaintenance(input), source: 'mifflin' };
  return { kcal: eer2023(input), source: 'eer2023' };
}
