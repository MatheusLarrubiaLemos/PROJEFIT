/**
 * Unidades, arredondamentos e validações numéricas (PLANO §5.0).
 */

/** Energia por grama de macronutriente (fatores de Atwater gerais, §5.4). */
export const KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
  alcohol: 7,
} as const;

/** 1 kcal = 4,184 kJ. Sem kcal no Open Food Facts, kcal = kJ ÷ 4,184 (§6.3). */
export const KJ_PER_KCAL = 4.184;

/** Sal = sódio × 2,5. Sem sódio no Open Food Facts, sódio = sal ÷ 2,5 (§6.3). */
export const SALT_PER_SODIUM = 2.5;

/** Quantas unidades do catálogo cabem em 1 g (para converter valores dados em gramas). */
export const PER_GRAM = { g: 1, mg: 1000, µg: 1_000_000 } as const;
export type MassUnit = keyof typeof PER_GRAM;

/**
 * Arredonda para `decimals` casas, com meio para longe do zero (0,125 → 0,13; −9,35 → −9,4).
 * Usa notação exponencial para evitar o erro clássico de ponto flutuante (1,005 → 1,01).
 */
export function roundTo(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return value;
  const abs = Math.abs(value);
  const viaExponent = Number(`${Math.round(Number(`${abs}e${decimals}`))}e-${decimals}`);
  // Números que o JS escreve em notação exponencial (ex.: 1e-7) não aceitam o truque → NaN.
  const rounded = Number.isNaN(viaExponent)
    ? Math.round(abs * 10 ** decimals) / 10 ** decimals
    : viaExponent;
  // Evita "-0" na tela.
  return rounded === 0 ? 0 : Math.sign(value) * rounded;
}

/** Arredonda para cima em `decimals` casas, tolerando ruído de ponto flutuante (74,0000000001 → 74,0). */
export function ceilTo(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.ceil(value * factor - 1e-9) / factor;
}

/** Meta de calorias: `Math.round(x / 10) * 10` (§5.0). */
export function roundKcalTarget(kcal: number): number {
  return Math.round(kcal / 10) * 10;
}

export function cmToM(cm: number): number {
  return cm / 100;
}

/** Garante número finito e > 0; lança RangeError com o nome do campo. */
export function assertPositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} deve ser um número positivo (recebido: ${value})`);
  }
}

/** Garante número finito e ≥ 0. */
export function assertNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} deve ser um número ≥ 0 (recebido: ${value})`);
  }
}
