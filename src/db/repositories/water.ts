import { asc, eq, sum } from 'drizzle-orm';

import { newId, nowIso } from '../ids';
import { waterEntries, type WaterEntry } from '../schema';
import type { AppDb } from '../types';

export function addWater(db: AppDb, date: string, ml: number, id: string = newId()): WaterEntry {
  return db.insert(waterEntries).values({ id, date, ml, createdAt: nowIso() }).returning().get();
}

export function listWaterByDate(db: AppDb, date: string): WaterEntry[] {
  return db
    .select()
    .from(waterEntries)
    .where(eq(waterEntries.date, date))
    .orderBy(asc(waterEntries.createdAt))
    .all();
}

export function totalWaterMl(db: AppDb, date: string): number {
  const row = db
    .select({ total: sum(waterEntries.ml) })
    .from(waterEntries)
    .where(eq(waterEntries.date, date))
    .get();
  return Number(row?.total ?? 0);
}

export function deleteWater(db: AppDb, id: string): void {
  db.delete(waterEntries).where(eq(waterEntries.id, id)).run();
}
