import { percentOfGoal, type NutrientGoals } from '@/core/goals';
import { NUTRIENT_CODES, NUTRIENTS, type NutrientCode, type NutrientMap } from '@/core/nutrients';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';

export interface PortionRow {
  code: NutrientCode;
  label: string;
  value: string;
  /** "12% da meta" ou, para limites, "16% do limite"; `null` sem meta. */
  pct: string | null;
}

/**
 * Tabela nutricional da porção (§8.5), na ordem do catálogo: só nutrientes conhecidos (sem dado
 * não vira zero), com a % da meta diária quando houver uma.
 */
export function portionRows(nutrients: NutrientMap, goals: NutrientGoals): PortionRow[] {
  return NUTRIENT_CODES.filter((code) => nutrients[code] !== undefined).map((code) => {
    const value = nutrients[code] as number;
    const info = NUTRIENTS[code];
    const goal = goals[code];
    const pct = percentOfGoal(value, goal);
    return {
      code,
      label: t.nutrients[code],
      value: `${formatNumber(value, info.decimals)} ${info.unit}`,
      pct:
        pct === null
          ? null
          : goal?.kind === 'max'
            ? t.diary.pctOfLimit(formatPct(pct))
            : t.diary.pctOfGoal(formatPct(pct)),
    };
  });
}
