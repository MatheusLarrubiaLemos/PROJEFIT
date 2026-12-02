import { eq } from 'drizzle-orm';

import { settings } from '../schema';
import type { AppDb } from '../types';

export function getSetting<T>(db: AppDb, key: string): T | undefined {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? (row.value as T) : undefined;
}

export function setSetting(db: AppDb, key: string, value: unknown): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();
}

export function deleteSetting(db: AppDb, key: string): void {
  db.delete(settings).where(eq(settings.key, key)).run();
}
