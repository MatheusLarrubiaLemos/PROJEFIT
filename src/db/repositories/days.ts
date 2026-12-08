import { and, asc, eq, gte, lte } from 'drizzle-orm';

import type { IsoDate } from '@/core/types';

import { nowIso } from '../ids';
import { diaryDays } from '../schema';
import type { AppDb } from '../types';

/** "Marcar dia como completo" (§8.3): o dia entra na calibração do gasto (§5.7). */
export function isDayComplete(db: AppDb, date: IsoDate): boolean {
  return db.select().from(diaryDays).where(eq(diaryDays.date, date)).get() !== undefined;
}

export function setDayComplete(db: AppDb, date: IsoDate, complete: boolean): void {
  if (complete) {
    db.insert(diaryDays).values({ date, completedAt: nowIso() }).onConflictDoNothing().run();
  } else {
    db.delete(diaryDays).where(eq(diaryDays.date, date)).run();
  }
}

/** Dias completos de `from` a `to` (inclusive), em ordem. */
export function listCompleteDays(db: AppDb, from: IsoDate, to: IsoDate): IsoDate[] {
  return db
    .select({ date: diaryDays.date })
    .from(diaryDays)
    .where(and(gte(diaryDays.date, from), lte(diaryDays.date, to)))
    .orderBy(asc(diaryDays.date))
    .all()
    .map((r) => r.date);
}
