import { asc, count, eq } from 'drizzle-orm';

import type { Meal } from '@/core/meals';
import type { IsoDate } from '@/core/types';

import { newId, nowIso } from '../ids';
import { scanQueue, type QueueRow } from '../schema';
import type { AppDb } from '../types';

export interface QueueInput {
  date: IsoDate;
  meal: Meal;
  /** JPEG já reduzido, em base64. */
  imageBase64: string;
  width: number;
  height: number;
}

/** Guarda a foto para analisar depois (sem internet ou com erro na análise). */
export function enqueueScan(db: AppDb, input: QueueInput): QueueRow {
  const row = {
    id: newId(),
    createdAt: nowIso(),
    status: 'pending' as const,
    error: null,
    ...input,
  };
  db.insert(scanQueue).values(row).run();
  return row;
}

/** Fotos na fila, da mais antiga para a mais nova. */
export function listQueue(db: AppDb): QueueRow[] {
  return db.select().from(scanQueue).orderBy(asc(scanQueue.createdAt)).all();
}

export function countQueue(db: AppDb): number {
  return db.select({ n: count() }).from(scanQueue).get()?.n ?? 0;
}

export function getQueued(db: AppDb, id: string): QueueRow | undefined {
  return db.select().from(scanQueue).where(eq(scanQueue.id, id)).get();
}

export function deleteQueued(db: AppDb, id: string): void {
  db.delete(scanQueue).where(eq(scanQueue.id, id)).run();
}
