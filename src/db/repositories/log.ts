import { and, asc, eq, gte, lte } from 'drizzle-orm';

import { newId, nowIso } from '../ids';
import { logEntries, type LogEntry, type NewLogEntry } from '../schema';
import type { AppDb } from '../types';

export type LogInput = Omit<NewLogEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

export function listLogByDate(db: AppDb, date: string): LogEntry[] {
  return db
    .select()
    .from(logEntries)
    .where(eq(logEntries.date, date))
    .orderBy(asc(logEntries.createdAt))
    .all();
}

/** Entradas entre duas datas (inclusive). */
export function listLogBetween(db: AppDb, from: string, to: string): LogEntry[] {
  return db
    .select()
    .from(logEntries)
    .where(and(gte(logEntries.date, from), lte(logEntries.date, to)))
    .orderBy(asc(logEntries.date), asc(logEntries.createdAt))
    .all();
}

export function addLogEntry(db: AppDb, input: LogInput): LogEntry {
  const now = nowIso();
  return db
    .insert(logEntries)
    .values({ ...input, id: input.id ?? newId(), createdAt: now, updatedAt: now })
    .returning()
    .get();
}

export function updateLogEntry(
  db: AppDb,
  id: string,
  patch: Partial<Omit<LogInput, 'id'>>,
): LogEntry | undefined {
  return db
    .update(logEntries)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(logEntries.id, id))
    .returning()
    .get();
}

export function deleteLogEntry(db: AppDb, id: string): void {
  db.delete(logEntries).where(eq(logEntries.id, id)).run();
}
