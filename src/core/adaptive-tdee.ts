/**
 * Calibração automática do gasto (TDEE adaptativo, PLANO §5.7). Puro.
 *
 * - Janela de 21 a 28 dias terminando no último dia fechado (hoje, se já marcado como completo;
 *   senão ontem), com ≥ 80% dos dias marcados como "dia completo" e ≥ 6 pesagens (dias
 *   distintos). Vale a janela mais longa que cumprir as duas condições.
 * - gasto_observado = média_kcal_ingerida − (tendência_fim − tendência_início) × 7700 / dias.
 *   A média é só dos dias completos; a tendência (§5.6) é a da primeira e a da última pesagem
 *   dentro da janela, e `dias` é o intervalo entre elas.
 * - Limitado a ±25% do valor da fórmula e arredondado como meta de kcal (§5.0). É só uma
 *   sugestão: aplica-se se a pessoa aceitar (`maintenanceOverrideKcal`).
 */
import { addDays, daysBetween } from './age';
import { KCAL_PER_KG } from './targets';
import type { IsoDate } from './types';
import { assertPositive, roundKcalTarget } from './units';
import { dailyAverages, trendSeries, type TrendPoint, type WeightPoint } from './weight-trend';

export const ADAPTIVE_MIN_DAYS = 21;
export const ADAPTIVE_MAX_DAYS = 28;
export const ADAPTIVE_MIN_COMPLETE_SHARE = 0.8;
export const ADAPTIVE_MIN_WEIGHINGS = 6;
/** ±25% do valor da fórmula. */
export const ADAPTIVE_MAX_DEVIATION = 0.25;

export interface AdaptiveInput {
  /** kcal registradas em cada dia marcado como completo (dias não marcados ficam de fora). */
  completeDays: readonly { date: IsoDate; kcal: number }[];
  weights: readonly WeightPoint[];
  /** Gasto de manutenção pela fórmula (EER 2023 ou Mifflin), sem a calibração. */
  formulaKcal: number;
  today: IsoDate;
}

export interface AdaptiveWindow {
  from: IsoDate;
  to: IsoDate;
  days: number;
  completeDays: number;
  weighings: number;
}

export type AdaptiveResult =
  | {
      status: 'ok';
      /** Sugestão: o observado, limitado a ±25% da fórmula e arredondado (§5.0). */
      suggestedKcal: number;
      /** Antes do limite e do arredondamento. */
      observedKcal: number;
      formulaKcal: number;
      /** O observado passou do limite e foi cortado. */
      clamped: 'low' | 'high' | null;
      meanIntakeKcal: number;
      /** tendência_fim − tendência_início (kg). */
      trendChangeKg: number;
      /** Dias entre a primeira e a última pesagem da janela. */
      trendDays: number;
      window: AdaptiveWindow;
    }
  | {
      status: 'insufficient';
      /** Contagem nos últimos 28 dias (até o último dia fechado), para mostrar o que falta. */
      window: AdaptiveWindow;
    };

/** Último dia fechado: hoje, se já marcado como completo; senão ontem. */
export function adaptiveEndDate(today: IsoDate, todayComplete: boolean): IsoDate {
  return todayComplete ? today : addDays(today, -1);
}

const inRange = (date: IsoDate, from: IsoDate, to: IsoDate) => date >= from && date <= to;

export function adaptiveMaintenance(input: AdaptiveInput): AdaptiveResult {
  assertPositive(input.formulaKcal, 'gasto pela fórmula');
  const complete = new Map(input.completeDays.map((d) => [d.date, d.kcal]));
  const end = adaptiveEndDate(input.today, complete.has(input.today));
  const daily = dailyAverages(input.weights);
  const series = trendSeries(daily);

  const windowOf = (days: number): AdaptiveWindow => {
    const from = addDays(end, -(days - 1));
    return {
      from,
      to: end,
      days,
      completeDays: [...complete.keys()].filter((d) => inRange(d, from, end)).length,
      weighings: daily.filter((p) => inRange(p.date, from, end)).length,
    };
  };

  for (let days = ADAPTIVE_MAX_DAYS; days >= ADAPTIVE_MIN_DAYS; days--) {
    const window = windowOf(days);
    if (window.completeDays < ADAPTIVE_MIN_COMPLETE_SHARE * days) continue;
    if (window.weighings < ADAPTIVE_MIN_WEIGHINGS) continue;

    const points = series.filter((p) => inRange(p.date, window.from, window.to));
    // ≥ 6 dias distintos de pesagem na janela: primeira e última existem e são diferentes.
    const first = points[0] as TrendPoint;
    const last = points[points.length - 1] as TrendPoint;
    const trendDays = daysBetween(first.date, last.date);
    const trendChangeKg = last.trendKg - first.trendKg;
    const intakes = [...complete.entries()]
      .filter(([date]) => inRange(date, window.from, window.to))
      .map(([, kcal]) => kcal);
    const meanIntakeKcal = intakes.reduce((sum, k) => sum + k, 0) / intakes.length;
    const observedKcal = meanIntakeKcal - (trendChangeKg * KCAL_PER_KG) / trendDays;

    const low = input.formulaKcal * (1 - ADAPTIVE_MAX_DEVIATION);
    const high = input.formulaKcal * (1 + ADAPTIVE_MAX_DEVIATION);
    const clamped = observedKcal < low ? 'low' : observedKcal > high ? 'high' : null;
    // Arredondado de 10 em 10 (§5.0) sem sair da faixa de ±25%.
    const minKcal = Math.ceil(low / 10) * 10;
    const maxKcal = Math.floor(high / 10) * 10;
    return {
      status: 'ok',
      suggestedKcal: Math.min(Math.max(roundKcalTarget(observedKcal), minKcal), maxKcal),
      observedKcal,
      formulaKcal: input.formulaKcal,
      clamped,
      meanIntakeKcal,
      trendChangeKg,
      trendDays,
      window,
    };
  }
  return { status: 'insufficient', window: windowOf(ADAPTIVE_MAX_DAYS) };
}
