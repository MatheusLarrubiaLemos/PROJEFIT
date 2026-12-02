import { createContext, useContext } from 'react';

import type { AppDb } from './types';

/** Banco disponível para as telas (o provider só libera as telas depois das migrations). */
export const DbContext = createContext<AppDb | null>(null);

export function useDb(): AppDb {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb() fora do DatabaseProvider');
  return db;
}
