import { randomUUID } from 'expo-crypto';

/** Identificador único (UUID v4) para linhas do banco. */
export function newId(): string {
  return randomUUID();
}

/** Momento atual em ISO (UTC). */
export function nowIso(): string {
  return new Date().toISOString();
}
