/**
 * Data local do aparelho ('YYYY-MM-DD'). O diário usa o fuso do aparelho (§4).
 */
import { formatIsoDate } from './age';
import type { IsoDate } from './types';

export function localIsoDate(date: Date): IsoDate {
  return formatIsoDate({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  });
}

export function todayIso(now: Date = new Date()): IsoDate {
  return localIsoDate(now);
}
