/**
 * Meta diária de cada nutriente (§5.3–§5.5), para a "% da meta" no detalhe do alimento (§8.5) e
 * na tela de Nutrientes (§8.7). O tipo da meta vem do catálogo (§6.1): mínimo, limite ou meta
 * aproximada. Nutrientes só informativos (ex.: açúcares totais) ficam sem meta.
 */
import type { DailyTargets } from './daily-targets';
import { NUTRIENTS, type GoalType, type NutrientCode } from './nutrients';

export interface NutrientGoal {
  value: number;
  kind: Exclude<GoalType, 'info'>;
}

export type NutrientGoals = Partial<Record<NutrientCode, NutrientGoal>>;

/** Meta de um nutriente com o tipo do catálogo; informativos não têm meta. */
export function goalOf(code: NutrientCode, value: number): NutrientGoal | undefined {
  const kind = NUTRIENTS[code].goalType;
  return kind === 'info' ? undefined : { value, kind };
}

/**
 * Primeiro as DRIs da faixa (§5.5); depois as metas da §5.3–§5.4, que valem por cima delas. Ex.:
 * para o sódio vale o limite da OMS (< 2.000 mg), não a AI do IOM (1.500 mg), que é informativa.
 */
export function nutrientGoals(targets: DailyTargets): NutrientGoals {
  const values: [NutrientCode, number][] = [
    ...targets.micros.map((dri): [NutrientCode, number] => [dri.code, dri.value]),
    ['energy_kcal', targets.calories.kcal],
    ['protein_g', targets.macros.proteinG],
    ['carbs_g', targets.macros.carbsG],
    ['fat_g', targets.macros.fatG],
    ['fiber_g', targets.fiberG],
    // Açúcares adicionados como aproximação dos açúcares livres da OMS (§5.4).
    ['added_sugars_g', targets.limits.freeSugarsMaxG],
    ['sat_fat_g', targets.limits.satFatMaxG],
    ['trans_fat_g', targets.limits.transFatMaxG],
    ['sodium_mg', targets.limits.sodiumMaxMg],
    ['potassium_mg', targets.potassiumMg],
  ];
  return Object.fromEntries(
    values
      .map(([code, value]) => [code, goalOf(code, value)] as const)
      .filter((entry) => entry[1] !== undefined),
  ) as NutrientGoals;
}

/** Porcentagem (0–∞) de um valor em relação à meta; `null` sem meta. */
export function percentOfGoal(value: number, goal: NutrientGoal | undefined): number | null {
  if (!goal || goal.value <= 0) return null;
  return (value / goal.value) * 100;
}
