import { desc } from 'drizzle-orm';

import { newId, nowIso } from '../ids';
import { scans, type ScanRow } from '../schema';
import type { AppDb } from '../types';

export type ScanInput = Omit<ScanRow, 'id' | 'createdAt'> & { id?: string };

export function addScan(db: AppDb, input: ScanInput): ScanRow {
  return db
    .insert(scans)
    .values({ ...input, id: input.id ?? newId(), createdAt: nowIso() })
    .returning()
    .get();
}

export function listScans(db: AppDb, limit = 50): ScanRow[] {
  return db.select().from(scans).orderBy(desc(scans.createdAt)).limit(limit).all();
}
