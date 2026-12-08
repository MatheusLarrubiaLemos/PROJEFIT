/**
 * Faixas de plausibilidade (PLANO §7.5, "Validação pós-resposta"): valem para o que vem da IA,
 * do Open Food Facts e para o que a pessoa digita no formulário de alimento.
 */

/** Quantidade de um item ou de uma porção, em g ou mL. */
export const AMOUNT_RANGE = { min: 1, max: 2000 } as const;

/** Energia por 100 g/mL. 900 kcal é a gordura pura (9 kcal/g). */
export const KCAL_PER_100_RANGE = { min: 0, max: 900 } as const;

/** Um nutriente medido em gramas não passa de 100 g em 100 g. */
export const GRAMS_PER_100_MAX = 100;

/**
 * Sódio por 100 g: o sal puro tem cerca de 39.300 mg (o sódio é 39,3% da massa do NaCl); 40.000
 * fica logo acima.
 */
export const SODIUM_MG_PER_100_MAX = 40_000;

/** Receita (Fase 9): peso pronto, em g (uma panela grande fica bem abaixo de 20 kg). */
export const RECIPE_YIELD_RANGE = { min: 1, max: 20_000 } as const;

/** Receita: em quantas porções o rendimento se divide. */
export const RECIPE_PORTIONS_RANGE = { min: 1, max: 100 } as const;
