import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { DaySummary } from '@/core/diary';
import type { MacroTargets } from '@/core/targets';
import { KCAL_PER_GRAM } from '@/core/units';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { MacroDonut } from '@/ui/charts/macro-donut';
import { Card } from '@/ui/components/card';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { useTheme } from '@/ui/hooks/use-theme';
import { foodRankColors, fontSize, macroColors, mealColors, othersColor } from '@/ui/theme';

import { dayFoodSlices, dayMacroSlices, dayMealSlices, spokenShares } from './day-slices';

type PieView = 'macros' | 'meals' | 'foods';

/** Pizza do dia (§8.3): rosca com [Macros | Refeições | Alimentos]; centro = kcal consumidas. */
export function DayPieCard({
  summary,
  macroGoals,
}: {
  summary: DaySummary;
  macroGoals: Pick<MacroTargets, 'proteinG' | 'carbsG' | 'fatG'> | null;
}) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const [view, setView] = useState<PieView>('macros');
  const slices =
    view === 'macros'
      ? dayMacroSlices(summary, macroGoals, macroColors[scheme])
      : view === 'meals'
        ? dayMealSlices(summary, mealColors[scheme])
        : dayFoodSlices(summary, foodRankColors[scheme], othersColor[scheme]);
  const describe =
    view === 'macros'
      ? t.diary.macrosA11y
      : view === 'meals'
        ? t.diary.mealsA11y
        : t.diary.foodsA11y;
  const empty = summary.kcal <= 0 && summary.macros.totalKcal <= 0;
  return (
    <Card title={t.diary.pieTitle} testID="pie-card">
      <SegmentedControl
        options={[
          { key: 'macros', label: t.diary.pieTabs.macros },
          { key: 'meals', label: t.diary.pieTabs.meals },
          { key: 'foods', label: t.diary.pieTabs.foods },
        ]}
        value={view}
        onChange={setView}
        accessibilityLabel={t.diary.pieTitle}
        testID="pie-tabs"
      />
      {empty ? (
        <Text style={[styles.note, { color: colors.textSecondary }]}>{t.diary.pieEmpty}</Text>
      ) : (
        <>
          <MacroDonut
            slices={slices}
            centerValue={formatNumber(summary.kcal, 0)}
            centerLabel="kcal"
            accessibilityLabel={describe(spokenShares(slices))}
            testID={`pie-${view}`}
          />
          {view === 'macros' ? (
            <Text style={[styles.note, { color: colors.textSecondary }]}>
              {t.diary.macroEnergyNote(
                String(KCAL_PER_GRAM.protein),
                String(KCAL_PER_GRAM.carbs),
                String(KCAL_PER_GRAM.fat),
                String(KCAL_PER_GRAM.alcohol),
              )}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
