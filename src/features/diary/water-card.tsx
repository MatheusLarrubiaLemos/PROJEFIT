import { StyleSheet, Text, View } from 'react-native';

import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

const ml = (value: number) => `${formatNumber(value, 0)} mL`;

/** Água do dia (§8.3): +250 / +500 mL, desfazer o último. */
export function WaterCard({
  totalMl,
  goalMl,
  onAdd,
  onUndo,
}: {
  totalMl: number;
  goalMl: number;
  onAdd: (ml: number) => void;
  onUndo: () => void;
}) {
  const colors = useTheme();
  const fraction = goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;
  return (
    <Card title={t.diary.waterTitle} testID="water-card">
      <Text
        style={[styles.value, { color: colors.text }]}
        accessibilityLabel={t.diary.waterA11y(ml(totalMl), ml(goalMl))}
        testID="water-total">
        {t.diary.waterOf(ml(totalMl), ml(goalMl))}
      </Text>
      <View
        style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View
          style={[styles.fill, { backgroundColor: colors.primary, width: `${fraction * 100}%` }]}
        />
      </View>
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label={t.diary.add250} onPress={() => onAdd(250)} testID="water-250" />
        </View>
        <View style={styles.flex}>
          <Button label={t.diary.add500} onPress={() => onAdd(500)} testID="water-500" />
        </View>
        <Button
          label={t.diary.undoWater}
          onPress={onUndo}
          variant="ghost"
          disabled={totalMl <= 0}
          testID="water-undo"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: fontSize.title, fontWeight: '700' },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  buttons: { flexDirection: 'row', gap: spacing.one, alignItems: 'center' },
  flex: { flex: 1 },
});
