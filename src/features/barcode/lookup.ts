/**
 * Código de barras → alimento (§7.8): primeiro o cache (`foods`, qualquer alimento com esse
 * código: do Open Food Facts, de um rótulo fotografado ou criado à mão), depois o Open Food Facts.
 * Produto encontrado e com energia vira `off:<código>` no banco e passa a funcionar sem internet.
 */
import { notifyDbChanged } from '@/db/live';
import { getFoodByBarcode, upsertFood } from '@/db/repositories/foods';
import type { FoodRow } from '@/db/schema';
import type { AppDb } from '@/db/types';

import {
  fetchOffProduct,
  type OffClientOptions,
  type OffErrorCode,
  type OffProduct,
  type OffResult,
} from './off-client';
import { firstBrand, foodFromOff, offProductName } from './product';

export type LookupResult =
  | { kind: 'found'; food: FoodRow; fromCache: boolean }
  /** Produto existe no OFF, mas sem as calorias do produto como vendido. */
  | {
      kind: 'incomplete';
      ean: string;
      name: string | null;
      brand: string | null;
      /** Há os valores do produto preparado (ex.: achocolatado com leite). */
      hasPrepared: boolean;
      product: OffProduct;
    }
  | { kind: 'not_found'; ean: string }
  | { kind: 'error'; ean: string; code: OffErrorCode };

export interface LookupDeps {
  fetchProduct?: (ean: string, options?: OffClientOptions) => Promise<OffResult>;
}

export async function lookupBarcode(
  db: AppDb,
  ean: string,
  deps: LookupDeps = {},
): Promise<LookupResult> {
  const cached = getFoodByBarcode(db, ean);
  if (cached) return { kind: 'found', food: cached, fromCache: true };

  const result = await (deps.fetchProduct ?? fetchOffProduct)(ean);
  if (result.kind === 'error') return { kind: 'error', ean, code: result.code };
  if (result.kind === 'not_found') return { kind: 'not_found', ean };

  const { product } = result;
  const input = foodFromOff(ean, product);
  if (!input) {
    return {
      kind: 'incomplete',
      ean,
      name: offProductName(product),
      brand: firstBrand(product.brands),
      hasPrepared: foodFromOff(ean, product, 'prepared') !== null,
      product,
    };
  }
  const food = upsertFood(db, input);
  notifyDbChanged();
  return { kind: 'found', food, fromCache: false };
}

/** "Usar os valores do produto preparado": grava a variante preparada como `off:<código>`. */
export function savePreparedProduct(db: AppDb, ean: string, product: OffProduct): FoodRow | null {
  const input = foodFromOff(ean, product, 'prepared');
  if (!input) return null;
  const food = upsertFood(db, input);
  notifyDbChanged();
  return food;
}
