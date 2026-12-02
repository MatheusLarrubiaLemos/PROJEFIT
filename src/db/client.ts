import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
import * as schema from './schema';
import { seedTaco } from './seed-taco';

export const DATABASE_NAME = 'projefit.db';

export type ExpoDb = ExpoSQLiteDatabase<typeof schema>;

let ready: Promise<ExpoDb> | null = null;

/**
 * Abre o banco, aplica as migrations do Drizzle e carrega a TACO no primeiro uso — uma única vez
 * por sessão do app (a promessa é reaproveitada).
 *
 * Abrimos com `openDatabaseAsync`: na web o SQLite roda num worker, e as chamadas síncronas só
 * funcionam depois que ele termina de carregar (SDK 58). Com avisos de mudança para o useLiveQuery.
 */
export function initDatabase(): Promise<ExpoDb> {
  ready ??= (async () => {
    const connection = await openDatabaseAsync(DATABASE_NAME, { enableChangeListener: true });
    try {
      const db = drizzle(connection, { schema });
      await migrate(db, migrations);
      seedTaco(db);
      return db;
    } catch (error) {
      await connection.closeAsync().catch(() => undefined);
      throw error;
    }
  })();
  ready.catch(() => {
    ready = null; // a próxima chamada tenta de novo (botão "Tentar de novo")
  });
  return ready;
}
