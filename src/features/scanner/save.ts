/**
 * Gravações do scanner (§7.7), sem React: o registro da análise em `scans` (tokens e custo) e o
 * "Salvar" da revisão → `log_entries` (cópia dos nutrientes) + alimentos em `foods` (Recentes).
 */
import type { Meal } from '@/core/meals';
import type { IsoDate } from '@/core/types';
import { newId } from '@/db/ids';
import { getFood, markFoodUsed, upsertFood } from '@/db/repositories/foods';
import { addLogEntry, deleteLogEntry } from '@/db/repositories/log';
import { addScan } from '@/db/repositories/scans';
import { getSetting, setSetting } from '@/db/repositories/settings';
import type { LogEntry, ScanRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import type { AnalyzeResponse, LabelResponse } from '@/server/contract';

import { itemNutrients, servingLabelFor, type ReviewItem } from './review';

export const DEVICE_ID_KEY = 'scanner.deviceId';

/** Identificador aleatório do aparelho, criado uma vez (limite de uso no servidor, §7.10). */
export function getDeviceId(db: AppDb): string {
  const saved = getSetting<string>(db, DEVICE_ID_KEY);
  if (saved) return saved;
  const id = newId();
  setSetting(db, DEVICE_ID_KEY, id);
  return id;
}

export type ScanMode = 'photo' | 'text' | 'label';

/** Análise que voltou do servidor: custo e tokens ficam registrados mesmo sem salvar a refeição. */
export function recordScanResult(
  db: AppDb,
  mode: ScanMode,
  response: AnalyzeResponse,
  latencyMs: number,
): ScanRow {
  return addScan(db, {
    id: response.scanId,
    mode,
    model: response.model,
    latencyMs,
    inputTokens: response.usage.inputTokens,
    outputTokens: response.usage.outputTokens,
    costUsd: response.usage.costUsd,
    status: response.isFood ? 'ok' : 'not_food',
    error: null,
  });
}

/** Leitura de rótulo (§7.9): custo registrado; ilegível conta como "nada aproveitável". */
export function recordLabelScan(db: AppDb, response: LabelResponse, latencyMs: number): ScanRow {
  return addScan(db, {
    id: response.scanId,
    mode: 'label',
    model: response.model,
    latencyMs,
    inputTokens: response.usage.inputTokens,
    outputTokens: response.usage.outputTokens,
    costUsd: response.usage.costUsd,
    status: response.label.legible ? 'ok' : 'not_food',
    error: null,
  });
}

export function recordScanError(
  db: AppDb,
  mode: ScanMode,
  code: string,
  latencyMs: number,
): ScanRow {
  return addScan(db, {
    mode,
    model: null,
    latencyMs,
    inputTokens: null,
    outputTokens: null,
    costUsd: null,
    status: 'error',
    error: code,
  });
}

/**
 * Salva os itens revisados numa transação. Alimentos novos da USDA e da IA entram em `foods` (com
 * o nome em português) para aparecerem em Recentes; os que já existem não são alterados.
 */
export function saveReviewedItems(
  db: AppDb,
  p: { items: readonly ReviewItem[]; date: IsoDate; meal: Meal; scanId: string | null },
): LogEntry[] {
  const base = Date.now();
  return db.transaction((tx) =>
    p.items.map((item, i) => {
      const { choice } = item;
      const fromScan = choice.source === 'usda' || choice.source === 'ai';
      // Só cria: um alimento que já existe (Recentes, outra análise) fica como está.
      if (fromScan && !getFood(tx, choice.foodId)) {
        upsertFood(tx, {
          id: choice.foodId,
          source: choice.source,
          sourceId: choice.source === 'usda' ? choice.foodId.replace(/^usda:/, '') : null,
          name: item.label,
          nameEn: choice.source === 'usda' ? choice.name : item.nameEn,
          basis: item.unit,
          per100: choice.per100,
        });
      }
      const entry = addLogEntry(tx, {
        // Mesma ordem da revisão no diário.
        createdAt: new Date(base + i).toISOString(),
        date: p.date,
        meal: p.meal,
        foodId: choice.foodId,
        name: fromScan ? item.label : choice.name,
        brand: null,
        amount: item.amount,
        unit: item.unit,
        servingLabel: servingLabelFor(item),
        nutrients: itemNutrients(item),
        source: choice.source,
        confidence: item.confidence,
        scanId: p.scanId,
      });
      markFoodUsed(tx, choice.foodId);
      return entry;
    }),
  );
}

/** "Desfazer" do modo automático: remove os itens recém-salvos. */
export function removeSavedEntries(db: AppDb, entries: readonly LogEntry[]): void {
  db.transaction((tx) => {
    for (const entry of entries) deleteLogEntry(tx, entry.id);
  });
}
