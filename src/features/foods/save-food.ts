/**
 * Gravação de alimentos do formulário: novo (lido do rótulo → `label:<uuid>`, à mão →
 * `custom:<uuid>`) ou correção de um já salvo. Os selos da lupa são recalculados (§6.7).
 */
import { anvisaFlags } from '@/core/anvisa';
import { newId } from '@/db/ids';
import { upsertFood } from '@/db/repositories/foods';
import type { FoodRow } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { ValidDraft } from './food-draft';

export type NewFoodSource = 'label' | 'custom';

/**
 * Alimentos que a pessoa pode corrigir: os do Open Food Facts (cadastro colaborativo, pode ter
 * erro), os lidos de rótulo e os criados à mão. TACO, USDA e IA ficam como vieram.
 */
export const EDITABLE_SOURCES: readonly FoodRow['source'][] = ['off', 'label', 'custom'];

export function isEditableFood(food: Pick<FoodRow, 'source'>): boolean {
  return EDITABLE_SOURCES.includes(food.source);
}

export function createFood(db: AppDb, draft: ValidDraft, source: NewFoodSource): FoodRow {
  return upsertFood(db, {
    id: `${source}:${newId()}`,
    source,
    name: draft.name,
    brand: draft.brand,
    barcode: draft.barcode,
    basis: draft.basis,
    per100: draft.per100,
    servings: draft.servings,
    anvisaFlags: anvisaFlags(draft.per100, draft.basis),
  });
}

/**
 * Correção: troca o que o formulário mostra e mantém o resto (origem, NOVA, imagem, favorito).
 * O formulário edita só a primeira porção; as outras (ex.: "Embalagem inteira") ficam, desde que a
 * base continue a mesma (500 g não vira 500 mL) e sem repetir o nome da porção editada.
 */
export function updateFood(db: AppDb, food: FoodRow, draft: ValidDraft): FoodRow {
  const others =
    draft.basis === food.basis
      ? food.servings
          .slice(1)
          .filter((s) => !draft.servings.some((edited) => edited.label === s.label))
      : [];
  return upsertFood(db, {
    id: food.id,
    source: food.source,
    sourceId: food.sourceId,
    name: draft.name,
    nameEn: food.nameEn,
    brand: draft.brand,
    barcode: draft.barcode ?? food.barcode,
    category: food.category,
    basis: draft.basis,
    per100: draft.per100,
    servings: [...draft.servings, ...others],
    novaGroup: food.novaGroup,
    nutriscore: food.nutriscore,
    anvisaFlags: anvisaFlags(draft.per100, draft.basis),
    imageUrl: food.imageUrl,
  });
}
