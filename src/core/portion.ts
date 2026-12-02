/**
 * Porções, totais e cobertura de dados (PLANO §6.1).
 *
 * Regras: somar só valores conhecidos; chave ausente = desconhecido (≠ 0).
 * Cobertura de um nutriente = kcal dos itens que têm o dado ÷ kcal total.
 */
import { NUTRIENT_CODES, type NutrientCode, type NutrientMap } from './nutrients';
import { assertNonNegative } from './units';

/** Nutrientes de uma quantidade (g ou mL) a partir dos valores por 100 g/100 mL. */
export function scaleNutrients(per100: NutrientMap, amount: number): NutrientMap {
  assertNonNegative(amount, 'quantidade');
  const out: NutrientMap = {};
  for (const code of NUTRIENT_CODES) {
    const v = per100[code];
    if (v !== undefined) out[code] = (v * amount) / 100;
  }
  return out;
}

/** Soma vários mapas: um nutriente entra no total se ao menos um item o tiver. */
export function sumNutrients(items: readonly NutrientMap[]): NutrientMap {
  const out: NutrientMap = {};
  for (const item of items) {
    for (const code of NUTRIENT_CODES) {
      const v = item[code];
      if (v !== undefined) out[code] = (out[code] ?? 0) + v;
    }
  }
  return out;
}

/**
 * Cobertura (0–1) de um nutriente: kcal dos itens que têm o dado ÷ kcal total.
 * Sem itens → 1. Se algum item tiver energia desconhecida, ou a energia total for 0 (ex.: só água
 * e café sem açúcar), o peso por kcal não é confiável: usa a fração de itens que têm o dado —
 * assim a própria energia também aparece como "dados parciais".
 */
export function nutrientCoverage(items: readonly NutrientMap[], code: NutrientCode): number {
  if (items.length === 0) return 1;
  const kcalOf = (item: NutrientMap) => item.energy_kcal ?? 0;
  const totalKcal = items.reduce((sum, item) => sum + kcalOf(item), 0);
  const allEnergyKnown = items.every((item) => item.energy_kcal !== undefined);
  if (!allEnergyKnown || totalKcal <= 0) {
    return items.filter((item) => item[code] !== undefined).length / items.length;
  }
  const covered = items
    .filter((item) => item[code] !== undefined)
    .reduce((sum, item) => sum + kcalOf(item), 0);
  return covered / totalKcal;
}

export interface TotalsWithCoverage {
  totals: NutrientMap;
  /** Cobertura (0–1) de cada nutriente do catálogo. */
  coverage: Record<NutrientCode, number>;
}

export function totalsWithCoverage(items: readonly NutrientMap[]): TotalsWithCoverage {
  const coverage = {} as Record<NutrientCode, number>;
  for (const code of NUTRIENT_CODES) coverage[code] = nutrientCoverage(items, code);
  return { totals: sumNutrients(items), coverage };
}

/** "dados parciais (X%)" deve aparecer quando a cobertura for menor que 100%. */
export function isPartialCoverage(coverage: number): boolean {
  return coverage < 1 - 1e-9;
}
