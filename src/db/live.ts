/**
 * Atualização das telas quando o banco muda. Toda escrita feita pelas telas passa por `mutate`,
 * que avisa os componentes; `useDbQuery` refaz a consulta quando isso acontece.
 * (Independe do driver: funciona com o expo-sqlite no app e com o sql.js nos testes.)
 */
import { useMemo, useSyncExternalStore } from 'react';

import { useDb } from './db-context';
import type { AppDb } from './types';

let version = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyDbChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
}

/** Executa uma escrita e avisa as telas. */
export function mutate<T>(db: AppDb, write: (db: AppDb) => T): T {
  const result = write(db);
  notifyDbChanged();
  return result;
}

export function useDbVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
}

/**
 * Consulta síncrona que é refeita quando o banco muda e quando `key` muda (os parâmetros da
 * consulta, ex.: a data do diário). A versão é passada à consulta para ser uma dependência de
 * verdade (o React Compiler descarta dependências artificiais).
 */
export function useDbQuery<T>(query: (db: AppDb, version: number) => T, key = ''): T {
  const db = useDb();
  const current = useDbVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => query(db, current), [db, current, key]);
}
