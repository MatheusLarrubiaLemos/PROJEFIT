/**
 * Progresso (PLANO §8.6): calorias por dia × meta, aderência (dias registrados), média semanal de
 * macros e janela do gráfico de peso. Puro.
 */
import { addDays, daysBetween } from './age';
import { macroEnergySplit, type MacroEnergySplit, type NutrientMap } from './nutrients';
import type { IsoDate } from './types';
import type { TrendPoint } from './weight-trend';

export interface DayEntry {
  date: IsoDate;
  nutrients: NutrientMap;
}

export interface DayCalories {
  date: IsoDate;
  /** Soma das kcal conhecidas do dia (0 sem registro). */
  kcal: number;
  /** O dia tem pelo menos um item registrado. */
  logged: boolean;
}

/** Todos os dias de `from` a `to` (inclusive), em ordem, com as kcal registradas. */
export function caloriesByDay(
  entries: readonly DayEntry[],
  from: IsoDate,
  to: IsoDate,
): DayCalories[] {
  const span = daysBetween(from, to);
  if (span < 0) throw new RangeError('período: início depois do fim');
  const byDate = new Map<IsoDate, { kcal: number }>();
  for (const e of entries) {
    const acc = byDate.get(e.date) ?? { kcal: 0 };
    acc.kcal += e.nutrients.energy_kcal ?? 0;
    byDate.set(e.date, acc);
  }
  return Array.from({ length: span + 1 }, (_, i) => {
    const date = addDays(from, i);
    const day = byDate.get(date);
    return { date, kcal: day?.kcal ?? 0, logged: day !== undefined };
  });
}

/** Aderência (§8.6): dias com registro no período. */
export function adherence(days: readonly DayCalories[]): { logged: number; total: number } {
  return { logged: days.filter((d) => d.logged).length, total: days.length };
}

/** Média de kcal dos dias registrados (dias vazios ficam de fora); 0 sem nenhum. */
export function averageLoggedKcal(days: readonly DayCalories[]): number {
  const logged = days.filter((d) => d.logged);
  return logged.length > 0 ? logged.reduce((sum, d) => sum + d.kcal, 0) / logged.length : 0;
}

export interface AverageMacros extends MacroEnergySplit {
  /** Gramas médias por dia registrado. */
  grams: { protein: number; carbs: number; fat: number; alcohol: number };
  /** Dias com registro usados na média. */
  days: number;
}

/**
 * Pizza da média semanal (§8.6): gramas médias por **dia registrado** (dias sem nada não puxam a
 * média para baixo) e a divisão de energia dos macros. Macro desconhecido conta como 0.
 */
export function averageMacros(entries: readonly DayEntry[]): AverageMacros {
  const days = new Set(entries.map((e) => e.date)).size;
  const sum = { protein: 0, carbs: 0, fat: 0, alcohol: 0 };
  for (const { nutrients: n } of entries) {
    sum.protein += n.protein_g ?? 0;
    sum.carbs += n.carbs_g ?? 0;
    sum.fat += n.fat_g ?? 0;
    sum.alcohol += n.alcohol_g ?? 0;
  }
  const per = (v: number) => (days > 0 ? v / days : 0);
  const grams = {
    protein: per(sum.protein),
    carbs: per(sum.carbs),
    fat: per(sum.fat),
    alcohol: per(sum.alcohol),
  };
  return {
    ...macroEnergySplit({
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      alcohol_g: grams.alcohol,
    }),
    grams,
    days,
  };
}

/** Períodos do gráfico de peso (§8.6). */
export type WeightRange = '1M' | '3M' | '6M' | '1A' | 'all';

export const WEIGHT_RANGE_DAYS: Record<Exclude<WeightRange, 'all'>, number> = {
  '1M': 30,
  '3M': 91,
  '6M': 182,
  '1A': 365,
};

/**
 * Pontos do período que termina em `today`. A tendência é calculada sobre TODO o histórico e só
 * depois recortada (o começo do período herda a tendência certa, não recomeça do zero).
 */
export function seriesInRange(
  series: readonly TrendPoint[],
  range: WeightRange,
  today: IsoDate,
): TrendPoint[] {
  if (range === 'all') return [...series];
  const from = addDays(today, -(WEIGHT_RANGE_DAYS[range] - 1));
  return series.filter((p) => p.date >= from && p.date <= today);
}
