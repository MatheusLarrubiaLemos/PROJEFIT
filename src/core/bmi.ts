/**
 * IMC, classificação da OMS, faixa de peso saudável e risco pela cintura (PLANO §5.1).
 *
 * Fontes:
 * - OMS — Obesity: preventing and managing the global epidemic (TRS 894): classes de IMC em adultos.
 * - OMS — Waist circumference and waist–hip ratio (consulta de especialistas, 2008): pontos de corte da cintura.
 * - NICE (2022) — relação cintura/estatura ≥ 0,5 indica risco aumentado.
 * - SISVAN/Ministério da Saúde — pessoas com 60+ anos: IMC adequado entre 22 e 27 (só informativo).
 */
import type { Sex } from './types';
import { assertPositive, ceilTo, cmToM } from './units';

export type BmiClass =
  | 'thinness_3'
  | 'thinness_2'
  | 'thinness_1'
  | 'normal'
  | 'overweight'
  | 'obesity_1'
  | 'obesity_2'
  | 'obesity_3';

/** Cor semântica da classe (a tela sempre mostra o texto junto; cor nunca sozinha). */
export type BmiColor = 'blue' | 'light_blue' | 'green' | 'yellow' | 'orange' | 'red' | 'dark_red';

export interface BmiClassInfo {
  cls: BmiClass;
  /** Limite inferior inclusivo (kg/m²). */
  min: number;
  /** Limite superior exclusivo (kg/m²); `Infinity` na última classe. */
  max: number;
  color: BmiColor;
}

/**
 * Tabela da OMS (§5.1). Classificação sempre pelo valor NÃO arredondado.
 * Os nomes das classes ("Magreza grau III"…) ficam em src/i18n.
 */
export const BMI_CLASSES: readonly BmiClassInfo[] = [
  { cls: 'thinness_3', min: 0, max: 16, color: 'blue' },
  { cls: 'thinness_2', min: 16, max: 17, color: 'blue' },
  { cls: 'thinness_1', min: 17, max: 18.5, color: 'light_blue' },
  { cls: 'normal', min: 18.5, max: 25, color: 'green' },
  { cls: 'overweight', min: 25, max: 30, color: 'yellow' },
  { cls: 'obesity_1', min: 30, max: 35, color: 'orange' },
  { cls: 'obesity_2', min: 35, max: 40, color: 'red' },
  { cls: 'obesity_3', min: 40, max: Infinity, color: 'dark_red' },
];

/** Faixa de IMC saudável usada para a faixa de peso: 18,5 a 24,9 (§5.1). */
export const HEALTHY_BMI_MIN = 18.5;
export const HEALTHY_BMI_MAX = 24.9;
/** "Acima do peso" pela OMS: IMC ≥ 25. */
export const OVERWEIGHT_BMI = 25;
/** IMC mínimo permitido para o peso-meta (bloqueio) e limiar de aviso (§5.3). */
export const TARGET_BMI_MIN = 18.5;
export const TARGET_BMI_WARNING = 20;
/** SISVAN — 60+ anos: IMC adequado entre 22 e 27 (apenas informação; não troca a classe da OMS). */
export const SISVAN_ELDERLY = { fromAge: 60, min: 22, max: 27 } as const;

/** IMC = peso (kg) / altura (m)². */
export function bmi(weightKg: number, heightCm: number): number {
  assertPositive(weightKg, 'peso');
  assertPositive(heightCm, 'altura');
  const h = cmToM(heightCm);
  return weightKg / (h * h);
}

export function classifyBmi(value: number): BmiClassInfo {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`IMC inválido: ${value}`);
  const found = BMI_CLASSES.find((c) => value >= c.min && value < c.max);
  // A última classe vai até Infinity, então sempre há resultado para valores finitos > 0.
  return found as BmiClassInfo;
}

/** Acima do peso pela classificação da OMS (IMC ≥ 25). */
export function isAboveHealthyWeight(value: number): boolean {
  return value >= OVERWEIGHT_BMI;
}

/** Peso correspondente a um IMC para a altura dada. */
export function weightForBmi(targetBmi: number, heightCm: number): number {
  assertPositive(heightCm, 'altura');
  const h = cmToM(heightCm);
  return targetBmi * h * h;
}

/** Faixa de peso saudável para a altura: 18,5 × h² a 24,9 × h². */
export function healthyWeightRange(heightCm: number): { minKg: number; maxKg: number } {
  return {
    minKg: weightForBmi(HEALTHY_BMI_MIN, heightCm),
    maxKg: weightForBmi(HEALTHY_BMI_MAX, heightCm),
  };
}

export interface HealthyRangeGap {
  position: 'below' | 'within' | 'above';
  /** Quantos kg faltam para entrar na faixa (0 se já está dentro). */
  kg: number;
}

/**
 * Posição do peso em relação à faixa saudável e quantos kg faltam para entrar nela.
 * A posição segue a classificação da OMS (normal = 18,5 ≤ IMC < 25), para não contradizer a
 * classe: com IMC entre 24,9 e 25 a pessoa está "dentro". Os kg usam os limites 18,5 e 24,9.
 */
export function healthyRangeGap(weightKg: number, heightCm: number): HealthyRangeGap {
  const value = bmi(weightKg, heightCm);
  const { minKg, maxKg } = healthyWeightRange(heightCm);
  if (value >= OVERWEIGHT_BMI) return { position: 'above', kg: weightKg - maxKg };
  if (value < HEALTHY_BMI_MIN) return { position: 'below', kg: minKg - weightKg };
  return { position: 'within', kg: 0 };
}

/** Menor peso-meta permitido: IMC 18,5, arredondado para cima em 0,1 kg (caso F: 59,94 → 60,0). */
export function minTargetWeightKg(heightCm: number): number {
  return ceilTo(weightForBmi(TARGET_BMI_MIN, heightCm), 1);
}

export type WaistRisk = 'normal' | 'increased' | 'substantially_increased';

/** Pontos de corte da cintura (OMS): risco aumentado H ≥ 94 / M ≥ 80; muito aumentado H ≥ 102 / M ≥ 88. */
export const WAIST_CUTOFFS_CM: Record<Sex, { increased: number; substantiallyIncreased: number }> =
  {
    male: { increased: 94, substantiallyIncreased: 102 },
    female: { increased: 80, substantiallyIncreased: 88 },
  };

export function waistRisk(sex: Sex, waistCm: number): WaistRisk {
  assertPositive(waistCm, 'cintura');
  const cut = WAIST_CUTOFFS_CM[sex];
  if (waistCm >= cut.substantiallyIncreased) return 'substantially_increased';
  if (waistCm >= cut.increased) return 'increased';
  return 'normal';
}

/** Relação cintura/estatura ≥ 0,5 indica risco aumentado (NICE 2022). */
export const WHTR_RISK_THRESHOLD = 0.5;

export function waistToHeightRatio(waistCm: number, heightCm: number): number {
  assertPositive(waistCm, 'cintura');
  assertPositive(heightCm, 'altura');
  return waistCm / heightCm;
}

export function isWaistToHeightRisk(ratio: number): boolean {
  return ratio >= WHTR_RISK_THRESHOLD;
}

/** Mostrar a nota do SISVAN para pessoas com 60+ anos. */
export function showsElderlyBmiNote(ageYears: number): boolean {
  return ageYears >= SISVAN_ELDERLY.fromAge;
}
