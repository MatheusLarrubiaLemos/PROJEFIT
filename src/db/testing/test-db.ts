import { join } from 'node:path';

import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import initSqlJs from 'sql.js';

import * as schema from '../schema';
import type { AppDb } from '../types';

/** Banco SQLite em memória (sql.js) com as mesmas migrations do app. */
export async function createTestDb(): Promise<AppDb> {
  const SQL = await initSqlJs();
  const db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: join(__dirname, '..', '..', '..', 'drizzle') });
  return db;
}
