import { addDays } from '@/core/age';
import { healthyWeightRange } from '@/core/bmi';
import { averageMacros, caloriesByDay, type DayEntry } from '@/core/progress';
import { rapidLossAlert } from '@/core/safety';
import type { IsoDate } from '@/core/types';
import { goalForecast, trendSeries, weightStats } from '@/core/weight-trend';
import { useDbQuery } from '@/db/live';
import { listLogBetween } from '@/db/repositories/log';
import { listWeights } from '@/db/repositories/weights';
import type { ProfileRow, WeightEntry } from '@/db/schema';

export function useWeightEntries(): WeightEntry[] {
  return useDbQuery((db) => listWeights(db));
}

/** Itens do diário de um período (para calorias por dia e a pizza semanal). */
export function useLogBetween(from: IsoDate, to: IsoDate): DayEntry[] {
  return useDbQuery((db) => listLogBetween(db, from, to), `${from}|${to}`);
}

/** Peso: tendência, estatísticas e previsão na data de hoje (§5.6), e o alerta de perda rápida. */
export function useWeightProgress(profile: ProfileRow, today: IsoDate) {
  const weights = useWeightEntries();
  const points = weights.map((w) => ({ date: w.date, weightKg: w.weightKg }));
  const series = trendSeries(points);
  const targetKg = profile.goal === 'lose' ? profile.targetWeightKg : null;
  const stats = weightStats(points, { heightCm: profile.heightCm, targetKg, asOf: today });
  const forecast =
    stats && targetKg !== null
      ? goalForecast({
          trendKg: stats.trendKg,
          targetKg,
          weeklyRateKg: stats.weeklyRateKg,
          fromDate: today,
        })
      : null;
  return {
    weights,
    series,
    stats,
    targetKg,
    forecast,
    healthy: healthyWeightRange(profile.heightCm),
    rapidLoss: rapidLossAlert(points, today),
  };
}

/** Calorias por dia e aderência nos últimos `days` dias; média de macros dos últimos 7. */
export function useIntakeProgress(today: IsoDate, days: 7 | 30) {
  const from = addDays(today, -29);
  const entries = useLogBetween(from, today);
  const weekFrom = addDays(today, -6);
  return {
    days: caloriesByDay(entries, addDays(today, -(days - 1)), today),
    week: averageMacros(entries.filter((e) => e.date >= weekFrom)),
  };
}
