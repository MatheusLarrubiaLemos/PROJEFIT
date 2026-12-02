/**
 * Metas completas do dia a partir do perfil, do peso usado (última pesagem) e da data
 * (PLANO §5.0: recalcular a cada nova pesagem, edição do perfil ou aniversário).
 */
import { ageOnDate } from './age';
import {
  bmi as computeBmi,
  classifyBmi,
  healthyRangeGap,
  healthyWeightRange,
  isAboveHealthyWeight,
  minTargetWeightKg,
  showsElderlyBmiNote,
  type BmiClassInfo,
  type HealthyRangeGap,
} from './bmi';
import {
  driBandForAge,
  driFor,
  upperLimitsFor,
  type DriBand,
  type DriValue,
  type UpperLimit,
} from './dri';
import { maintenanceKcal, type MaintenanceResult } from './energy';
import { effectiveGoal, goalAvailability, isAgeAllowed, type GoalAvailability } from './safety';
import {
  dailyCalorieTarget,
  defaultWaterGoalMl,
  fiberTargetG,
  macroSplitFor,
  macroTargets,
  potassiumTargetMg,
  validateMacroSplit,
  whoLimits,
  type CalorieTargetResult,
  type MacroTargets,
  type MacroWarning,
  type WhoLimits,
} from './targets';
import type {
  ActivityLevel,
  EnergyMethod,
  Goal,
  IsoDate,
  MacroPreset,
  MacroSplit,
  Sex,
  WeeklyRateKg,
} from './types';

/** Campos do perfil (§4) usados no cálculo. */
export interface ProfileInput {
  sex: Sex;
  birthDate: IsoDate;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  targetWeightKg: number | null;
  weeklyRateKg: WeeklyRateKg;
  energyMethod: EnergyMethod;
  macroPreset: MacroPreset;
  customMacros: MacroSplit | null;
  pregnantOrLactating: boolean;
  maintenanceOverrideKcal: number | null;
  waterGoalMl: number | null;
}

export interface DailyTargets {
  ageYears: number;
  driBand: DriBand;
  bmi: {
    value: number;
    cls: BmiClassInfo;
    aboveHealthyWeight: boolean;
    healthyRange: { minKg: number; maxKg: number };
    gap: HealthyRangeGap;
    minTargetWeightKg: number;
    showElderlyNote: boolean;
  };
  goal: {
    requested: Goal;
    effective: Goal;
    availability: GoalAvailability;
    /** Peso atual ≤ peso-meta: o app passa a "manter" e sugere revisar a meta. */
    targetReached: boolean;
  };
  maintenance: MaintenanceResult;
  calories: CalorieTargetResult;
  macros: MacroTargets;
  macroWarnings: MacroWarning[];
  fiberG: number;
  limits: WhoLimits;
  potassiumMg: number;
  waterMl: number;
  micros: DriValue[];
  upperLimits: UpperLimit[];
}

export function computeDailyTargets(
  profile: ProfileInput,
  weightKg: number,
  onDate: IsoDate,
): DailyTargets {
  const ageYears = ageOnDate(profile.birthDate, onDate);
  if (!isAgeAllowed(ageYears)) throw new RangeError('App para maiores de 18 anos');

  const bmiValue = computeBmi(weightKg, profile.heightCm);
  const availability = goalAvailability({
    bmi: bmiValue,
    pregnantOrLactating: profile.pregnantOrLactating,
  });
  const targetReached =
    profile.goal === 'lose' &&
    profile.targetWeightKg !== null &&
    weightKg <= profile.targetWeightKg;
  const goal: Goal = targetReached ? 'maintain' : effectiveGoal(profile.goal, availability);

  const maintenance = maintenanceKcal({
    sex: profile.sex,
    ageYears,
    heightCm: profile.heightCm,
    weightKg,
    activity: profile.activityLevel,
    method: profile.energyMethod,
    overrideKcal: profile.maintenanceOverrideKcal,
  });
  const calories = dailyCalorieTarget({
    sex: profile.sex,
    maintenanceKcal: maintenance.kcal,
    weightKg,
    goal,
    weeklyRateKg: profile.weeklyRateKg,
    pregnantOrLactating: profile.pregnantOrLactating,
  });
  const split = macroSplitFor(profile.macroPreset, profile.customMacros);

  return {
    ageYears,
    driBand: driBandForAge(ageYears),
    bmi: {
      value: bmiValue,
      cls: classifyBmi(bmiValue),
      aboveHealthyWeight: isAboveHealthyWeight(bmiValue),
      healthyRange: healthyWeightRange(profile.heightCm),
      gap: healthyRangeGap(weightKg, profile.heightCm),
      minTargetWeightKg: minTargetWeightKg(profile.heightCm),
      showElderlyNote: showsElderlyBmiNote(ageYears),
    },
    goal: { requested: profile.goal, effective: goal, availability, targetReached },
    maintenance,
    calories,
    macros: macroTargets({
      kcal: calories.kcal,
      split,
      weightKg,
      heightCm: profile.heightCm,
    }),
    macroWarnings: validateMacroSplit(split).warnings,
    fiberG: fiberTargetG(profile.sex, ageYears),
    limits: whoLimits(calories.kcal),
    potassiumMg: potassiumTargetMg(profile.sex, ageYears),
    waterMl: profile.waterGoalMl ?? defaultWaterGoalMl(profile.sex),
    micros: driFor(profile.sex, ageYears),
    upperLimits: upperLimitsFor(ageYears),
  };
}
