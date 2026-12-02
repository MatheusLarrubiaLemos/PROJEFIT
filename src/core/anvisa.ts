/**
 * Rotulagem nutricional frontal ("lupa") da ANVISA e selo NOVA (PLANO §6.7).
 *
 * Fonte: ANVISA — Instrução Normativa nº 75/2020, Anexo XV (limites por 100 g ou 100 mL);
 * RDC nº 429/2020. NOVA: classificação do Open Food Facts; grupo 4 = ultraprocessado
 * (Guia Alimentar para a População Brasileira).
 */
import type { NutrientMap } from './nutrients';

export type AnvisaNutrient = 'added_sugars' | 'saturated_fat' | 'sodium';

/** Limites a partir dos quais o produto leva "ALTO EM …" (valores por 100 g ou 100 mL). */
export const ANVISA_LIMITS = {
  solid: { added_sugars_g: 15, sat_fat_g: 6, sodium_mg: 600 },
  liquid: { added_sugars_g: 7.5, sat_fat_g: 3, sodium_mg: 300 },
} as const;

/**
 * Selos "ALTO EM …" (textos em src/i18n) para valores por 100 g (sólido, base 'g') ou 100 mL (líquido, base 'ml').
 * Valor desconhecido não gera selo.
 */
export function anvisaFlags(per100: NutrientMap, basis: 'g' | 'ml'): AnvisaNutrient[] {
  const limits = basis === 'ml' ? ANVISA_LIMITS.liquid : ANVISA_LIMITS.solid;
  const flags: AnvisaNutrient[] = [];
  const reaches = (value: number | undefined, limit: number) =>
    value !== undefined && value >= limit;
  if (reaches(per100.added_sugars_g, limits.added_sugars_g)) flags.push('added_sugars');
  if (reaches(per100.sat_fat_g, limits.sat_fat_g)) flags.push('saturated_fat');
  if (reaches(per100.sodium_mg, limits.sodium_mg)) flags.push('sodium');
  return flags;
}

/** NOVA grupo 4 → selo "Ultraprocessado". */
export function isUltraProcessed(novaGroup: number | null | undefined): boolean {
  return novaGroup === 4;
}
