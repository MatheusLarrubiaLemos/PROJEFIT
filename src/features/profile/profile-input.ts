import type { ProfileInput } from '@/core/daily-targets';
import { WEEKLY_RATE_OPTIONS, RECOMMENDED_WEEKLY_RATE } from '@/core/targets';
import type { WeeklyRateKg } from '@/core/types';
import type { ProfileRow } from '@/db/schema';

/** Ritmo salvo no banco (número) → um dos ritmos oferecidos (§5.3). */
export function toWeeklyRate(value: number): WeeklyRateKg {
  return WEEKLY_RATE_OPTIONS.find((r) => Math.abs(r - value) < 1e-9) ?? RECOMMENDED_WEEKLY_RATE;
}

/** Linha do perfil (banco) → entrada do motor nutricional. */
export function toProfileInput(row: ProfileRow): ProfileInput {
  return {
    sex: row.sex,
    birthDate: row.birthDate,
    heightCm: row.heightCm,
    activityLevel: row.activityLevel,
    goal: row.goal,
    targetWeightKg: row.targetWeightKg,
    weeklyRateKg: toWeeklyRate(row.weeklyRateKg),
    energyMethod: row.energyMethod,
    macroPreset: row.macroPreset,
    customMacros: row.customMacros,
    pregnantOrLactating: row.pregnantOrLactating,
    maintenanceOverrideKcal: row.maintenanceOverrideKcal,
    waterGoalMl: row.waterGoalMl,
  };
}
