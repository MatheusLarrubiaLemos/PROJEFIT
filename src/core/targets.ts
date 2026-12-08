/**
 * Metas diárias: calorias com proteções, macronutrientes, fibra, limites da OMS, potássio e água
 * (PLANO §5.3 e §5.4).
 *
 * Fontes:
 * - IOM — DRIs de macronutrientes (AMDR; AI de fibra) e de água/eletrólitos (AI de potássio e água),
 *   conferidas na Health Canada em 02/12/2026.
 * - OMS — Healthy diet (fact sheet) e diretrizes de gorduras e carboidratos (2023): açúcares livres,
 *   gordura saturada, trans, gordura total e sódio.
 * - Pisos de calorias (1.500/1.200), teto de déficit (1.000 kcal/dia), regra de 1% do peso por semana
 *   e 7.700 kcal ≈ 1 kg são POLÍTICA DE SEGURANÇA DO APP (prática conservadora comum), não norma
 *   internacional (§5.3).
 */
import { driBandForAge, SODIUM_WHO_LIMIT_MG } from './dri';
import { weightForBmi } from './bmi';
import type { Goal, MacroPreset, MacroSplit, Sex, WeeklyRateKg } from './types';
import { KCAL_PER_GRAM, assertPositive, roundKcalTarget } from './units';

// ---------------------------------------------------------------------------------------------
// Calorias (§5.3)
// ---------------------------------------------------------------------------------------------

/** Aproximação: 7.700 kcal ≈ 1 kg de peso corporal. */
export const KCAL_PER_KG = 7700;
/** Teto do déficit diário (política do app). */
export const MAX_DAILY_DEFICIT_KCAL = 1000;
/** Ritmo máximo: 1% do peso por semana (política do app). */
export const MAX_WEEKLY_RATE_FRACTION = 0.01;
/** Pisos de calorias (política do app). */
export const CALORIE_FLOOR_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

export const WEEKLY_RATE_OPTIONS: readonly WeeklyRateKg[] = [0.25, 0.5, 0.75, 1.0];
const MIN_WEEKLY_RATE: WeeklyRateKg = 0.25;
export const RECOMMENDED_WEEKLY_RATE: WeeklyRateKg = 0.5;

/** Ritmos oferecidos na tela: só os permitidos pela regra de 1% do peso. */
export function allowedWeeklyRates(weightKg: number): WeeklyRateKg[] {
  assertPositive(weightKg, 'peso');
  const max = MAX_WEEKLY_RATE_FRACTION * weightKg;
  return WEEKLY_RATE_OPTIONS.filter((rate) => rate <= max + 1e-9);
}

/**
 * Ritmo que vale para o peso: o escolhido, se a regra de 1% permitir; senão o maior permitido
 * (o mais próximo, porque os permitidos são sempre os menores). A tela mostra este como marcado.
 */
export function clampWeeklyRate(rate: WeeklyRateKg, weightKg: number): WeeklyRateKg {
  const allowed = allowedWeeklyRates(weightKg);
  if (allowed.includes(rate)) return rate;
  return allowed[allowed.length - 1] ?? MIN_WEEKLY_RATE;
}

export interface CalorieTargetInput {
  sex: Sex;
  maintenanceKcal: number;
  weightKg: number;
  goal: Goal;
  weeklyRateKg: WeeklyRateKg;
  pregnantOrLactating: boolean;
}

export interface CalorieTargetResult {
  /** Meta diária, arredondada para dezenas. */
  kcal: number;
  maintenanceKcal: number;
  /** Ritmo realmente usado (após a regra de 1%); 0 se manter. */
  appliedWeeklyRateKg: number;
  /** Déficit planejado após o teto (antes do piso); 0 se manter. */
  plannedDeficitKcal: number;
  /** Perda semanal esperada com a meta final: (manutenção − meta) × 7 / 7700, nunca negativa. */
  effectiveWeeklyLossKg: number;
  /** O que precisa ser sinalizado e explicado na tela (§5.3). */
  flags: {
    /** Objetivo manter ou gestante/lactante: meta = manutenção. */
    maintenanceOnly: boolean;
    /** O ritmo escolhido passava de 1% do peso por semana. */
    rateLimited: boolean;
    /** O déficit passava de 1.000 kcal/dia. */
    deficitCapped: boolean;
    /** O piso de calorias (1.500 H / 1.200 M) segurou a meta. */
    floorApplied: boolean;
  };
}

/**
 * Meta diária de calorias com proteções (§5.3):
 * ritmo = min(ritmo escolhido, 1% do peso); déficit = min(ritmo × 7700 / 7, 1000);
 * meta = min(manutenção, max(manutenção − déficit, piso)); meta arredondada para dezenas.
 */
export function dailyCalorieTarget(input: CalorieTargetInput): CalorieTargetResult {
  const { sex, maintenanceKcal, weightKg, goal, weeklyRateKg, pregnantOrLactating } = input;
  assertPositive(maintenanceKcal, 'gasto de manutenção');
  assertPositive(weightKg, 'peso');

  if (goal === 'maintain' || pregnantOrLactating) {
    return {
      kcal: roundKcalTarget(maintenanceKcal),
      maintenanceKcal,
      appliedWeeklyRateKg: 0,
      plannedDeficitKcal: 0,
      effectiveWeeklyLossKg: 0,
      flags: {
        maintenanceOnly: true,
        rateLimited: false,
        deficitCapped: false,
        floorApplied: false,
      },
    };
  }

  const maxRate = MAX_WEEKLY_RATE_FRACTION * weightKg;
  const rate = Math.min(weeklyRateKg, maxRate);
  const rawDeficit = (rate * KCAL_PER_KG) / 7;
  const deficit = Math.min(rawDeficit, MAX_DAILY_DEFICIT_KCAL);
  const floor = CALORIE_FLOOR_KCAL[sex];
  const unrounded = Math.min(maintenanceKcal, Math.max(maintenanceKcal - deficit, floor));
  const kcal = roundKcalTarget(unrounded);

  return {
    kcal,
    maintenanceKcal,
    appliedWeeklyRateKg: rate,
    plannedDeficitKcal: deficit,
    effectiveWeeklyLossKg: Math.max(0, ((maintenanceKcal - kcal) * 7) / KCAL_PER_KG),
    flags: {
      maintenanceOnly: false,
      rateLimited: weeklyRateKg > maxRate,
      deficitCapped: rawDeficit > MAX_DAILY_DEFICIT_KCAL,
      floorApplied: maintenanceKcal - deficit < floor,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Macronutrientes (§5.4)
// ---------------------------------------------------------------------------------------------

export const MACRO_PRESETS: Record<Exclude<MacroPreset, 'custom'>, MacroSplit> = {
  balanced: { proteinPct: 25, carbsPct: 45, fatPct: 30 },
  high_protein: { proteinPct: 30, carbsPct: 45, fatPct: 25 },
  high_carb: { proteinPct: 20, carbsPct: 55, fatPct: 25 },
};

/** AMDR do IOM (% da energia) usada no plano para todos os usuários (§5.4). */
export const AMDR = {
  protein: { min: 10, max: 35 },
  carbs: { min: 45, max: 65 },
  fat: { min: 20, max: 35 },
} as const;
/** Teto da OMS para gordura total: ≤ 30% da energia. */
export const WHO_MAX_FAT_PCT = 30;

export type MacroWarning =
  'protein_outside_amdr' | 'carbs_outside_amdr' | 'fat_outside_amdr' | 'fat_above_who';

export interface MacroSplitValidation {
  /** As três porcentagens são números ≥ 0 e somam 100. */
  valid: boolean;
  warnings: MacroWarning[];
}

/** Valida uma divisão de macros (personalizada): soma 100 e avisos de AMDR/OMS. */
export function validateMacroSplit(split: MacroSplit): MacroSplitValidation {
  const values = [split.proteinPct, split.carbsPct, split.fatPct];
  const valid =
    values.every((v) => Number.isFinite(v) && v >= 0) &&
    Math.abs(values.reduce((a, b) => a + b, 0) - 100) < 1e-6;
  const warnings: MacroWarning[] = [];
  const outside = (v: number, r: { min: number; max: number }) => v < r.min || v > r.max;
  if (outside(split.proteinPct, AMDR.protein)) warnings.push('protein_outside_amdr');
  if (outside(split.carbsPct, AMDR.carbs)) warnings.push('carbs_outside_amdr');
  if (outside(split.fatPct, AMDR.fat)) warnings.push('fat_outside_amdr');
  if (split.fatPct > WHO_MAX_FAT_PCT) warnings.push('fat_above_who');
  return { valid, warnings };
}

export function macroSplitFor(preset: MacroPreset, custom?: MacroSplit | null): MacroSplit {
  if (preset !== 'custom') return MACRO_PRESETS[preset];
  if (!custom) throw new RangeError('Preset personalizado exige a divisão de macros');
  return custom;
}

/** Piso de proteína: 0,8 g × min(peso atual, peso no IMC 25). */
export const PROTEIN_FLOOR_G_PER_KG = 0.8;
/** O piso usa no máximo o peso deste IMC (quem está acima usa esse peso de referência). */
export const PROTEIN_FLOOR_MAX_BMI = 25;

export function proteinFloorG(weightKg: number, heightCm: number): number {
  assertPositive(weightKg, 'peso');
  return PROTEIN_FLOOR_G_PER_KG * Math.min(weightKg, weightForBmi(PROTEIN_FLOOR_MAX_BMI, heightCm));
}

export interface MacroTargets {
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** O piso de proteína foi aplicado (energia tirada do carboidrato). */
  proteinFloorApplied: boolean;
  /** Divisão final em % da meta (após o piso), sem arredondar. */
  split: MacroSplit;
}

/**
 * Gramas de macros (§5.4): P = kcal×p/4, C = kcal×c/4, G = kcal×g/9; gramas arredondadas.
 * Se a proteína ficar abaixo do piso, sobe para o piso e a mesma energia sai do carboidrato
 * (se o carboidrato não bastar — só em divisões personalizadas extremas —, o resto sai da
 * gordura; a energia total nunca passa da meta).
 */
export function macroTargets(input: {
  kcal: number;
  split: MacroSplit;
  weightKg: number;
  heightCm: number;
}): MacroTargets {
  const { kcal, split, weightKg, heightCm } = input;
  assertPositive(kcal, 'meta de calorias');
  if (!validateMacroSplit(split).valid) {
    throw new RangeError('A divisão de macros precisa somar 100%');
  }
  let proteinKcal = (kcal * split.proteinPct) / 100;
  let carbsKcal = (kcal * split.carbsPct) / 100;
  let fatKcal = (kcal * split.fatPct) / 100;

  const floorKcal = proteinFloorG(weightKg, heightCm) * KCAL_PER_GRAM.protein;
  const proteinFloorApplied = proteinKcal < floorKcal;
  if (proteinFloorApplied) {
    let missing = floorKcal - proteinKcal;
    const fromCarbs = Math.min(missing, carbsKcal);
    carbsKcal -= fromCarbs;
    missing -= fromCarbs;
    const fromFat = Math.min(missing, fatKcal);
    fatKcal -= fromFat;
    missing -= fromFat;
    proteinKcal = floorKcal - missing;
  }

  return {
    proteinG: Math.round(proteinKcal / KCAL_PER_GRAM.protein),
    carbsG: Math.round(carbsKcal / KCAL_PER_GRAM.carbs),
    fatG: Math.round(fatKcal / KCAL_PER_GRAM.fat),
    proteinFloorApplied,
    split: {
      proteinPct: (proteinKcal / kcal) * 100,
      carbsPct: (carbsKcal / kcal) * 100,
      fatPct: (fatKcal / kcal) * 100,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Fibra, limites da OMS, potássio e água (§5.4)
// ---------------------------------------------------------------------------------------------

/** Meta de fibra da OMS: 25 g/dia. */
export const WHO_FIBER_G = 25;

/** AI de fibra do IOM por sexo e faixa (H 14–50: 38; H 51+: 30; M 14–18: 26; M 19–50: 25; M 51+: 21). */
export function iomFiberAiG(sex: Sex, ageYears: number): number {
  const band = driBandForAge(ageYears);
  const fiftyOnePlus = band === '51-70' || band === '71+';
  if (sex === 'male') return fiftyOnePlus ? 30 : 38;
  if (band === '14-18') return 26;
  return fiftyOnePlus ? 21 : 25;
}

/** Meta de fibra: maior valor entre 25 g (OMS) e a AI do IOM. */
export function fiberTargetG(sex: Sex, ageYears: number): number {
  return Math.max(WHO_FIBER_G, iomFiberAiG(sex, ageYears));
}

export interface WhoLimits {
  /** Açúcares livres < 10% da energia (g). */
  freeSugarsMaxG: number;
  /** Ideal < 5% da energia (g). */
  freeSugarsIdealG: number;
  /** Gordura saturada < 10% da energia (g). */
  satFatMaxG: number;
  /** Gordura trans < 1% da energia (g). */
  transFatMaxG: number;
  /** Sódio < 2.000 mg (= 5 g de sal). */
  sodiumMaxMg: number;
}

export function whoLimits(kcal: number): WhoLimits {
  assertPositive(kcal, 'meta de calorias');
  return {
    freeSugarsMaxG: (kcal * 0.1) / KCAL_PER_GRAM.carbs,
    freeSugarsIdealG: (kcal * 0.05) / KCAL_PER_GRAM.carbs,
    satFatMaxG: (kcal * 0.1) / KCAL_PER_GRAM.fat,
    transFatMaxG: (kcal * 0.01) / KCAL_PER_GRAM.fat,
    sodiumMaxMg: SODIUM_WHO_LIMIT_MG,
  };
}

/** Recomendação da OMS para potássio (informativa): ≥ 3.510 mg/dia. */
export const WHO_POTASSIUM_MIN_MG = 3510;

/** Meta de potássio: AI do IOM — H 3.400 / M 2.600 mg (18 anos: 3.000 / 2.300). */
export function potassiumTargetMg(sex: Sex, ageYears: number): number {
  const age18 = driBandForAge(ageYears) === '14-18';
  if (sex === 'male') return age18 ? 3000 : 3400;
  return age18 ? 2300 : 2600;
}

/** AI de água total do IOM (litros/dia): H 3,7 / M 2,7 (18 anos: 3,3 / 2,3). */
export function iomTotalWaterAiL(sex: Sex, ageYears: number): number {
  const age18 = driBandForAge(ageYears) === '14-18';
  if (sex === 'male') return age18 ? 3.3 : 3.7;
  return age18 ? 2.3 : 2.7;
}

/**
 * Meta padrão de água em bebidas (ajustável pelo usuário): 3.000 mL (H) / 2.200 mL (M),
 * ≈ 80% da AI de água total do IOM (§5.4). O plano não dá outro valor para 18 anos (ver D-015).
 */
export const DEFAULT_WATER_GOAL_ML: Record<Sex, number> = { male: 3000, female: 2200 };

export function defaultWaterGoalMl(sex: Sex): number {
  return DEFAULT_WATER_GOAL_ML[sex];
}
