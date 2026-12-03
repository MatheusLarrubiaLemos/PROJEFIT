/**
 * Produto do Open Food Facts → alimento do app (`off:<código>`, §6.3): nome, marca, base g/mL,
 * nutrientes por 100, porções, NOVA e selos da lupa (calculados aqui, §6.7).
 */
import { anvisaFlags } from '@/core/anvisa';
import { offBasis, offPer100, parsePackageQuantity, type OffVariant } from '@/core/off';
import { AMOUNT_RANGE } from '@/core/ranges';
import { roundTo } from '@/core/units';
import type { FoodInput } from '@/db/repositories/foods';
import type { Serving } from '@/db/schema';
import { t } from '@/i18n';

import type { OffProduct } from './off-client';

/** Porções acima disso não entram como atalho (mesmo teto da quantidade no app, §7.5). */
const MAX_SERVING = AMOUNT_RANGE.max;

export function offFoodId(ean: string): string {
  return `off:${ean}`;
}

/** Primeira marca da lista ("Yoki, golo" → "Yoki"). */
export function firstBrand(brands: string | null | undefined): string | null {
  const brand = brands?.split(',')[0]?.trim();
  return brand ? brand : null;
}

export function offProductName(product: OffProduct): string | null {
  const name = product.product_name_pt?.trim() || product.product_name?.trim();
  return name ? name : null;
}

/**
 * Rótulo da porção a partir do texto do OFF, sem a medida (que o app mostra ao lado):
 * "1 colher de sopa (10 g)" → "1 colher de sopa"; "30 g (2 biscoitos)" → "2 biscoitos";
 * "200ml" → "Porção".
 */
export function servingLabel(text: string | null | undefined): string {
  const cleaned = (text ?? '')
    .replace(/\d+(?:[.,]\d+)?\s*(?:kg|g|mg|l|dl|cl|ml)\b/gi, ' ')
    .replace(/[()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /\p{L}/u.test(cleaned) ? cleaned : t.barcode.serving;
}

function positiveNumber(value: number | string | null | undefined): number | null {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** Porção declarada e embalagem inteira, na base do alimento. */
export function offServings(product: OffProduct, basis: 'g' | 'ml'): Serving[] {
  const servings: Serving[] = [];
  const serving = positiveNumber(product.serving_quantity);
  if (serving !== null && serving <= MAX_SERVING) {
    servings.push({ label: servingLabel(product.serving_size), amount: roundTo(serving, 1) });
  }
  const pack = parsePackageQuantity(product.quantity);
  if (
    pack &&
    pack.basis === basis &&
    pack.amount <= MAX_SERVING &&
    !servings.some((s) => s.amount === pack.amount)
  ) {
    servings.push({ label: t.barcode.wholePackage, amount: pack.amount });
  }
  return servings;
}

function novaGroup(value: number | string | null | undefined): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 4 ? n : null;
}

function nutriscore(value: string | null | undefined): string | null {
  const grade = value?.trim().toLowerCase();
  return grade && /^[a-e]$/.test(grade) ? grade : null;
}

/**
 * Alimento a gravar, ou `null` quando a variante não tem energia (cadastro incompleto). A
 * variante "preparado" leva o sufixo no nome, para ninguém confundir com o produto como vendido.
 */
export function foodFromOff(
  ean: string,
  product: OffProduct,
  variant: OffVariant = 'as_sold',
): FoodInput | null {
  const per100 = offPer100(product.nutriments ?? {}, variant);
  if (per100.energy_kcal === undefined) return null;
  // Preparado: a base é a do preparo (a quantidade da embalagem é a do produto como vendido).
  const basis =
    variant === 'prepared'
      ? offBasis(product.nutrition_data_prepared_per, null)
      : offBasis(product.nutrition_data_per, product.quantity);
  const name = offProductName(product) ?? t.barcode.unnamed(ean);
  const image = product.image_front_small_url?.trim();
  return {
    id: offFoodId(ean),
    source: 'off',
    sourceId: ean,
    name: variant === 'prepared' ? t.barcode.preparedName(name) : name,
    brand: firstBrand(product.brands),
    barcode: ean,
    basis,
    per100,
    servings: variant === 'prepared' ? [] : offServings(product, basis),
    novaGroup: novaGroup(product.nova_group),
    nutriscore: nutriscore(product.nutriscore_grade),
    anvisaFlags: anvisaFlags(per100, basis),
    imageUrl: image?.startsWith('https://') ? image : null,
  };
}
