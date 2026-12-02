import type { AverageMacros } from '@/core/progress';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import type { DonutSlice } from '@/ui/charts/macro-donut';
import type { MacroColors } from '@/ui/theme';

/** Pizza da média semanal (§8.6): energia de cada macro, com "g/dia (%)". */
export function weekMacroSlices(week: AverageMacros, colors: MacroColors): DonutSlice[] {
  const keys = [
    'protein',
    'carbs',
    'fat',
    ...(week.kcal.alcohol > 0 ? (['alcohol'] as const) : []),
  ] as const;
  return keys.map((key) => ({
    key,
    label: t.macros[key],
    value: week.kcal[key],
    color: colors[key],
    detail: t.progress.perDay(formatNumber(week.grams[key], 0), formatPct(week.pct[key])),
  }));
}
