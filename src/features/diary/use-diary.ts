import { summarizeDay, type DaySummary, type DiaryItem } from '@/core/diary';
import type { IsoDate } from '@/core/types';
import { useDbQuery } from '@/db/live';
import { listLogByDate } from '@/db/repositories/log';
import { totalWaterMl } from '@/db/repositories/water';
import type { LogEntry } from '@/db/schema';

export const toDiaryItem = (e: LogEntry): DiaryItem => ({
  id: e.id,
  meal: e.meal,
  name: e.name,
  foodId: e.foodId,
  nutrients: e.nutrients,
});

export interface DiaryDay {
  entries: LogEntry[];
  summary: DaySummary;
  waterMl: number;
}

/** Itens, totais e água de um dia, refeitos quando o banco ou a data mudam. */
export function useDiaryDay(date: IsoDate): DiaryDay {
  const entries = useDbQuery((db) => listLogByDate(db, date), date);
  const waterMl = useDbQuery((db) => totalWaterMl(db, date), date);
  return { entries, summary: summarizeDay(entries.map(toDiaryItem)), waterMl };
}
