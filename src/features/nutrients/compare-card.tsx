import { StyleSheet, Text } from 'react-native';

import type { NutrientReport } from '@/core/nutrient-report';
import type { NutrientCode } from '@/core/nutrients';
import { spokenShares } from '@/features/diary/day-slices';
import { formatGramsShort } from '@/features/diary/format';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import { MacroDonut, type DonutSlice } from '@/ui/charts/macro-donut';
import { Card } from '@/ui/components/card';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, macroColors, type MacroColors } from '@/ui/theme';

import type { ReportPeriod } from './report-data';

const MACRO_CODES = {
  protein: 'protein_g',
  carbs: 'carbs_g',
  fat: 'fat_g',
  alcohol: 'alcohol_g',
} as const satisfies Record<keyof MacroColors, NutrientCode>;

/**
 * Rosca comparativa (§9 MacroDonut `compare`): anel de fora = energia dos macros consumidos,
 * anel de dentro = a das metas. Legenda "Proteína 82/159 g · 24% (meta 25%)".
 */
export function compareSlices(
  report: NutrientReport,
  colors: MacroColors,
): { outer: DonutSlice[]; inner: DonutSlice[] | undefined } {
  const rowOf = (code: NutrientCode) => report.rows.find((r) => r.code === code);
  const target = report.targetMacros;
  const keys = [
    'protein',
    'carbs',
    'fat',
    ...(report.macros.kcal.alcohol > 0 ? ['alcohol' as const] : []),
  ] as const;
  const outer = keys.map((key): DonutSlice => {
    const row = rowOf(MACRO_CODES[key]);
    const consumed = formatGramsShort(row?.value);
    const pct = formatPct(report.macros.pct[key]);
    const goal = row?.goal;
    return {
      key,
      label: t.macros[key],
      value: report.macros.kcal[key],
      color: colors[key],
      detail:
        goal && target && key !== 'alcohol'
          ? t.nutrientsScreen.compareLegend(
              consumed,
              formatNumber(goal.value, 0),
              pct,
              formatPct(target.pct[key]),
            )
          : t.nutrientsScreen.compareLegendNoGoal(consumed, pct),
    };
  });
  const inner = target
    ? (['protein', 'carbs', 'fat'] as const).map((key): DonutSlice => ({
        key,
        label: t.macros[key],
        value: target.kcal[key],
        color: colors[key],
        detail: '',
      }))
    : undefined;
  return { outer, inner };
}

export function MacroCompareCard({
  report,
  period,
}: {
  report: NutrientReport;
  period: ReportPeriod;
}) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const { outer, inner } = compareSlices(report, macroColors[scheme]);
  const energy = report.rows.find((r) => r.code === 'energy_kcal')?.value ?? 0;
  return (
    <Card title={t.nutrientsScreen.compareTitle} testID="nutrients-compare">
      <MacroDonut
        slices={outer}
        inner={inner}
        centerValue={formatNumber(energy, 0)}
        centerLabel={period === 'week' ? t.nutrientsScreen.kcalPerDay : 'kcal'}
        accessibilityLabel={t.nutrientsScreen.compareA11y(
          spokenShares(outer),
          inner ? spokenShares(inner) : t.nutrientsScreen.noData,
        )}
        testID="nutrients-donut"
      />
      {inner ? (
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t.nutrientsScreen.compareHint}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
