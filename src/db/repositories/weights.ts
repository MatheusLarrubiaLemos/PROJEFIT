import { asc, desc, eq } from 'drizzle-orm';

import { newId, nowIso } from '../ids';
import { weightEntries, type NewWeightEntry, type WeightEntry } from '../schema';
import type { AppDb } from '../types';

export type WeightInput = Omit<NewWeightEntry, 'id' | 'createdAt'> & { id?: string };

export function listWeights(db: AppDb): WeightEntry[] {
  return db
    .select()
    .from(weightEntries)
    .orderBy(asc(weightEntries.date), asc(weightEntries.createdAt))
    .all();
}

export function latestWeight(db: AppDb): WeightEntry | undefined {
  return db
    .select()
    .from(weightEntries)
    .orderBy(desc(weightEntries.date), desc(weightEntries.createdAt))
    .limit(1)
    .get();
}

export function addWeight(db: AppDb, input: WeightInput): WeightEntry {
  return db
    .insert(weightEntries)
    .values({ ...input, id: input.id ?? newId(), createdAt: nowIso() })
    .returning()
    .get();
}

export function getWeight(db: AppDb, id: string): WeightEntry | undefined {
  return db.select().from(weightEntries).where(eq(weightEntries.id, id)).get();
}

/** Atualiza só os campos informados; sem nenhum campo, devolve a pesagem como está. */
export function updateWeight(
  db: AppDb,
  id: string,
  patch: Partial<Omit<WeightInput, 'id'>>,
): WeightEntry | undefined {
  const changes = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  if (Object.keys(changes).length === 0) return getWeight(db, id);
  return db.update(weightEntries).set(changes).where(eq(weightEntries.id, id)).returning().get();
}

/** Volta uma pesagem excluída igual (mesmo id e horário): "Desfazer". Idempotente. */
export function restoreWeight(db: AppDb, entry: WeightEntry): void {
  db.insert(weightEntries).values(entry).onConflictDoNothing().run();
}

export function deleteWeight(db: AppDb, id: string): void {
  db.delete(weightEntries).where(eq(weightEntries.id, id)).run();
}
