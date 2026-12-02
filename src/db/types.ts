import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Banco do app em modo síncrono. No aparelho é o driver do expo-sqlite; nos testes, o sql.js —
 * os repositórios aceitam qualquer um dos dois.
 */
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
