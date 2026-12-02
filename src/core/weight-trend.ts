/**
 * Peso: tendência, ritmo semanal, previsão da meta e estatísticas (PLANO §5.6).
 */
import { addDays, daysBetween } from './age';
import { bmi, classifyBmi, type BmiClassInfo } from './bmi';
import type { IsoDate } from './types';
import { assertPositive } from './units';

export interface WeightPoint {
  date: IsoDate;
  weightKg: number;
}

export interface TrendPoint extends WeightPoint {
  trendKg: number;
}

/** α da média móvel exponencial por dia (§5.6). */
export const TREND_ALPHA_PER_DAY = 0.1;

/** Várias pesagens no mesmo dia → média do dia. Resultado em ordem de data. */
export function dailyAverages(entries: readonly WeightPoint[]): WeightPoint[] {
  const byDate = new Map<IsoDate, { sum: number; count: number }>();
  for (const { date, weightKg } of entries) {
    assertPositive(weightKg, 'peso');
    daysBetween(date, date); // valida a data
    const acc = byDate.get(date) ?? { sum: 0, count: 0 };
    acc.sum += weightKg;
    acc.count += 1;
    byDate.set(date, acc);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b)) // 'YYYY-MM-DD' ordena como texto
    .map(([date, { sum, count }]) => ({ date, weightKg: sum / count }));
}

/**
 * Tendência: começa no primeiro peso; depois
 * α_ef = 1 − 0,9^(dias desde a pesagem anterior); tendência += α_ef × (peso − tendência).
 */
export function trendSeries(entries: readonly WeightPoint[]): TrendPoint[] {
  const daily = dailyAverages(entries);
  const out: TrendPoint[] = [];
  for (const point of daily) {
    const prev = out[out.length - 1];
    if (!prev) {
      out.push({ ...point, trendKg: point.weightKg });
      continue;
    }
    const gap = daysBetween(prev.date, point.date);
    const alpha = 1 - (1 - TREND_ALPHA_PER_DAY) ** gap;
    out.push({ ...point, trendKg: prev.trendKg + alpha * (point.weightKg - prev.trendKg) });
  }
  return out;
}

/**
 * Tendência em uma data: a da última pesagem até aquela data (a média exponencial só muda
 * quando há pesagem nova). `null` se a data for anterior à primeira pesagem ou se essa última
 * pesagem for mais antiga que `maxStaleDays` (evita comparar com uma base velha demais).
 */
export function trendAt(
  series: readonly TrendPoint[],
  date: IsoDate,
  maxStaleDays = Infinity,
): number | null {
  let found: TrendPoint | null = null;
  for (const p of series) {
    if (daysBetween(p.date, date) < 0) break;
    found = p;
  }
  if (!found || daysBetween(found.date, date) > maxStaleDays) return null;
  return found.trendKg;
}

export const RATE_WINDOW_DAYS = 28;
export const RATE_MIN_WEIGHINGS = 4;
export const RATE_MIN_SPAN_DAYS = 10;

/**
 * Ritmo semanal (kg/semana; negativo = perda): inclinação por mínimos quadrados da tendência nos
 * últimos 28 dias (contando o dia de referência) × 7. Exige ≥ 4 pesagens cobrindo ≥ 10 dias.
 * Referência: `asOf` ou a data da última pesagem.
 */
export function weeklyRateKg(series: readonly TrendPoint[], asOf?: IsoDate): number | null {
  const last = series[series.length - 1];
  if (!last) return null;
  const ref = asOf ?? last.date;
  const windowPoints = series.filter((p) => {
    const age = daysBetween(p.date, ref);
    return age >= 0 && age < RATE_WINDOW_DAYS;
  });
  if (windowPoints.length < RATE_MIN_WEIGHINGS) return null;
  const first = windowPoints[0] as TrendPoint;
  const lastInWindow = windowPoints[windowPoints.length - 1] as TrendPoint;
  if (daysBetween(first.date, lastInWindow.date) < RATE_MIN_SPAN_DAYS) return null;

  const xs = windowPoints.map((p) => daysBetween(first.date, p.date));
  const ys = windowPoints.map((p) => p.trendKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - meanX) * ((ys[i] as number) - meanY);
    den += (x - meanX) ** 2;
  });
  return (num / den) * 7;
}

/** Acima disso, "sem previsão confiável" (§5.6). */
export const FORECAST_MAX_WEEKS = 104;

export type GoalForecast =
  | { status: 'reached' }
  | { status: 'no_rate' }
  | { status: 'not_losing' }
  | { status: 'unreliable'; weeks: number }
  | { status: 'ok'; weeks: number; date: IsoDate };

/**
 * Previsão da meta: se o ritmo for de perda e a tendência > meta,
 * semanas = (tendência − meta) / |ritmo|; acima de 104 semanas, sem previsão confiável.
 */
export function goalForecast(input: {
  trendKg: number;
  targetKg: number;
  weeklyRateKg: number | null;
  fromDate: IsoDate;
}): GoalForecast {
  const { trendKg, targetKg, weeklyRateKg: rate, fromDate } = input;
  if (trendKg <= targetKg) return { status: 'reached' };
  if (rate === null) return { status: 'no_rate' };
  if (rate >= 0) return { status: 'not_losing' };
  const weeks = (trendKg - targetKg) / Math.abs(rate);
  if (weeks > FORECAST_MAX_WEEKS) return { status: 'unreliable', weeks };
  return { status: 'ok', weeks, date: addDays(fromDate, Math.ceil(weeks * 7)) };
}

/**
 * Variações de 7 e 30 dias só usam uma base com pesagem até 3 (7 dias) ou 7 (30 dias) dias antes
 * da data de comparação — sem isso, semanas sem pesagem seriam contadas como 7 dias.
 */
export const CHANGE_MAX_STALE_DAYS = { 7: 3, 30: 7 } as const;

export interface WeightStats {
  startKg: number;
  currentKg: number;
  trendKg: number;
  /** Peso inicial − atual (positivo = perdeu). */
  totalLostKg: number;
  /** % do caminho até a meta (0–100), ou null sem meta abaixo do peso inicial. */
  goalProgressPct: number | null;
  /** Variação da tendência em 7 e 30 dias (negativo = perda), ou null sem histórico. */
  change7dKg: number | null;
  change30dKg: number | null;
  weeklyRateKg: number | null;
  bmi: number;
  bmiClass: BmiClassInfo;
}

/**
 * Estatísticas do Progresso (§5.6) na data `asOf` (padrão: a última pesagem).
 * Só entram as pesagens até `asOf`; sem nenhuma, `null`.
 */
export function weightStats(
  entries: readonly WeightPoint[],
  options: { heightCm: number; targetKg?: number | null; asOf?: IsoDate },
): WeightStats | null {
  const all = trendSeries(entries);
  const { asOf } = options;
  const series = asOf ? all.filter((p) => daysBetween(p.date, asOf) >= 0) : all;
  const first = series[0];
  const last = series[series.length - 1];
  if (!first || !last) return null;
  const ref = asOf ?? last.date;
  const trendNow = last.trendKg;
  const changeOver = (days: 7 | 30) => {
    const past = trendAt(series, addDays(ref, -days), CHANGE_MAX_STALE_DAYS[days]);
    return past === null ? null : trendNow - past;
  };
  const target = options.targetKg ?? null;
  let goalProgressPct: number | null = null;
  if (target !== null && first.weightKg > target) {
    const pct = ((first.weightKg - last.weightKg) / (first.weightKg - target)) * 100;
    goalProgressPct = Math.min(100, Math.max(0, pct));
  }
  const currentBmi = bmi(last.weightKg, options.heightCm);
  return {
    startKg: first.weightKg,
    currentKg: last.weightKg,
    trendKg: trendNow,
    totalLostKg: first.weightKg - last.weightKg,
    goalProgressPct,
    change7dKg: changeOver(7),
    change30dKg: changeOver(30),
    weeklyRateKg: weeklyRateKg(series, ref),
    bmi: currentBmi,
    bmiClass: classifyBmi(currentBmi),
  };
}
