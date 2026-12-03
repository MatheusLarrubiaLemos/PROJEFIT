import { StyleSheet, View } from 'react-native';

import type { NutrientMap } from '@/core/nutrients';
import { macroEnergySplit } from '@/core/nutrients';
import { formatGramsShort, formatKcalValue } from '@/features/diary/format';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import { MacroDonut, type DonutSlice } from '@/ui/charts/macro-donut';
import { Card } from '@/ui/components/card';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { macroColors } from '@/ui/theme';

/** Totais da revisão (§7.7): mini-rosca dos macros pela energia e kcal somadas dos itens. */
export function ReviewTotalsCard({ totals }: { totals: NutrientMap }) {
  const scheme = useColorScheme();
  const grams = {
    protein: totals.protein_g ?? 0,
    carbs: totals.carbs_g ?? 0,
    fat: totals.fat_g ?? 0,
    alcohol: totals.alcohol_g ?? 0,
  };
  const split = macroEnergySplit({
    protein_g: grams.protein,
    carbs_g: grams.carbs,
    fat_g: grams.fat,
    alcohol_g: grams.alcohol,
  });
  const keys = [
    'protein',
    'carbs',
    'fat',
    ...(grams.alcohol > 0 ? ['alcohol' as const] : []),
  ] as const;
  const slices: DonutSlice[] = keys.map((key) => ({
    key,
    label: t.macros[key],
    value: split.kcal[key],
    color: macroColors[scheme][key],
    detail: t.diary.macroLegendNoGoal(formatGramsShort(grams[key]), formatPct(split.pct[key])),
  }));
  const kcal = totals.energy_kcal;
  const spoken = slices.map((s) => `${s.label}: ${s.detail}`).join('; ');
  return (
    <Card title={t.scanner.totalTitle} testID="review-totals">
      <View style={styles.row}>
        <MacroDonut
          slices={slices}
          centerValue={kcal === undefined ? '?' : formatNumber(kcal, 0)}
          centerLabel="kcal"
          size={132}
          accessibilityLabel={`${t.scanner.totalTitle}: ${formatKcalValue(kcal)}. ${spoken}`}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center' },
});
