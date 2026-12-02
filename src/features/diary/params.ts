import { useLocalSearchParams } from 'expo-router';

import { isValidIsoDate } from '@/core/age';
import { localIsoDate } from '@/core/dates';
import {
  DEFAULT_MEALS_CONFIG,
  mealForTime,
  MEALS,
  type Meal,
  type MealsConfig,
} from '@/core/meals';
import type { IsoDate } from '@/core/types';

export interface DiaryTarget {
  date: IsoDate;
  meal: Meal;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/**
 * Data e refeição de destino vindas da rota, validadas. Sem data (ou inválida): hoje. Sem
 * refeição: a do horário atual (§7.7), respeitando "Lanches" ligado ou não.
 */
export function parseDiaryTarget(
  params: { date?: string | string[]; meal?: string | string[] },
  now: Date = new Date(),
  config: MealsConfig = DEFAULT_MEALS_CONFIG,
): DiaryTarget {
  const date = first(params.date);
  const meal = first(params.meal);
  return {
    date: date && isValidIsoDate(date) ? date : localIsoDate(now),
    meal: (MEALS as readonly string[]).includes(meal ?? '')
      ? (meal as Meal)
      : mealForTime(hhmm(now), config),
  };
}

export function useDiaryTarget(config?: MealsConfig): DiaryTarget {
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  return parseDiaryTarget(params, new Date(), config);
}
