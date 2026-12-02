import type { MacroTargets } from '@/core/targets';
import { formatGrams, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import type { DonutSlice } from '@/ui/charts/macro-donut';
import type { MacroColors } from '@/ui/theme';

/** Fatias da rosca da meta (energia de cada macro), na ordem fixa P → C → G. */
export function targetMacroSlices(macros: MacroTargets, colors: MacroColors): DonutSlice[] {
  return [
    {
      key: 'protein',
      label: t.macros.protein,
      value: macros.split.proteinPct,
      color: colors.protein,
      detail: `${formatGrams(macros.proteinG)} · ${formatPct(macros.split.proteinPct)}`,
    },
    {
      key: 'carbs',
      label: t.macros.carbs,
      value: macros.split.carbsPct,
      color: colors.carbs,
      detail: `${formatGrams(macros.carbsG)} · ${formatPct(macros.split.carbsPct)}`,
    },
    {
      key: 'fat',
      label: t.macros.fat,
      value: macros.split.fatPct,
      color: colors.fat,
      detail: `${formatGrams(macros.fatG)} · ${formatPct(macros.split.fatPct)}`,
    },
  ];
}
