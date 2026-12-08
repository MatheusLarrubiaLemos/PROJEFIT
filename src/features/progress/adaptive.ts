import { addDays } from '@/core/age';
import { ADAPTIVE_MAX_DAYS, adaptiveMaintenance, type AdaptiveResult } from '@/core/adaptive-tdee';
import { maintenanceKcal } from '@/core/energy';
import { caloriesByDay } from '@/core/progress';
import type { IsoDate } from '@/core/types';
import { useDbQuery } from '@/db/live';
import { listCompleteDays } from '@/db/repositories/days';
import { listLogBetween } from '@/db/repositories/log';
import { listWeights } from '@/db/repositories/weights';
import type { ProfileRow } from '@/db/schema';

export interface AdaptiveView {
  result: AdaptiveResult;
  /** Gasto pela fórmula (sem a calibração), com o peso e a idade de hoje. */
  formulaKcal: number;
  /** Calibração em uso, se a pessoa já aceitou uma. */
  overrideKcal: number | null;
}

/**
 * Calibração do gasto (§5.7) com os dados do banco: dias marcados como completos nos últimos 28
 * dias (mais hoje) com as kcal registradas, e todas as pesagens (a tendência depende do histórico).
 * Dia marcado sem nenhum item não entra: 0 kcal não é um dia completo.
 */
export function useAdaptiveTdee(
  profile: ProfileRow,
  ageYears: number,
  weightKg: number,
  today: IsoDate,
): AdaptiveView {
  const from = addDays(today, -ADAPTIVE_MAX_DAYS);
  const data = useDbQuery(
    (db) => ({
      complete: listCompleteDays(db, from, today),
      entries: listLogBetween(db, from, today),
      weights: listWeights(db),
    }),
    today,
  );
  const kcalByDay = new Map(
    caloriesByDay(data.entries, from, today)
      .filter((d) => d.logged)
      .map((d) => [d.date, d.kcal]),
  );
  const formulaKcal = maintenanceKcal({
    sex: profile.sex,
    ageYears,
    heightCm: profile.heightCm,
    weightKg,
    activity: profile.activityLevel,
    method: profile.energyMethod,
  }).kcal;
  const result = adaptiveMaintenance({
    completeDays: data.complete.flatMap((date) => {
      const kcal = kcalByDay.get(date);
      return kcal === undefined ? [] : [{ date, kcal }];
    }),
    weights: data.weights.map((w) => ({ date: w.date, weightKg: w.weightKg })),
    formulaKcal,
    today,
  });
  return { result, formulaKcal, overrideKcal: profile.maintenanceOverrideKcal };
}
