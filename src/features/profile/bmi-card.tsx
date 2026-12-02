import { StyleSheet, Text, View } from 'react-native';

import type { DailyTargets } from '@/core/daily-targets';
import { formatKg, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Card } from '@/ui/components/card';
import { BmiScale } from '@/ui/charts/bmi-scale';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

/** Card de IMC (§5.1, §8.2 e §8.6): valor, classe da OMS, escala, faixa saudável e notas. */
export function BmiCard({ targets }: { targets: DailyTargets }) {
  const colors = useTheme();
  const { bmi } = targets;
  const value = formatNumber(bmi.value, 1);
  const label = t.bmiClasses[bmi.cls.cls];
  const gapText =
    bmi.gap.position === 'above'
      ? t.bmi.gapAbove(formatKg(bmi.gap.kg))
      : bmi.gap.position === 'below'
        ? t.bmi.gapBelow(formatKg(bmi.gap.kg))
        : t.bmi.within;

  return (
    <Card title={t.bmi.title} testID="bmi-card">
      <View style={styles.headline}>
        <Text style={[styles.value, { color: colors.text }]} testID="bmi-value">
          {value}
        </Text>
        <Text style={[styles.class, { color: colors.text }]} testID="bmi-class">
          {label}
        </Text>
      </View>
      {bmi.aboveHealthyWeight ? (
        <Banner
          tone="warning"
          message={t.bmi.aboveBanner(value, t.bmiClassesShort[bmi.cls.cls])}
          testID="bmi-above-banner"
        />
      ) : null}
      <BmiScale bmi={bmi.value} />
      <Text style={[styles.body, { color: colors.text }]} testID="bmi-healthy-range">
        {t.bmi.healthyRange(formatKg(bmi.healthyRange.minKg), formatKg(bmi.healthyRange.maxKg))}
      </Text>
      <Text style={[styles.body, { color: colors.text }]} testID="bmi-gap">
        {gapText}
      </Text>
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t.bmi.noteMuscle}</Text>
      {bmi.showElderlyNote ? (
        <Text style={[styles.note, { color: colors.textSecondary }]}>{t.bmi.noteElderly}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headline: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  value: { fontSize: 40, fontWeight: '700' },
  class: { fontSize: fontSize.title, fontWeight: '600' },
  body: { fontSize: fontSize.body, lineHeight: 22 },
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
