import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { NutrientBar } from '@/ui/charts/nutrient-bar';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing, statusColors } from '@/ui/theme';

import type { RowView, StatusView } from './row-view';

/** Cor do ícone de estado; o texto ao lado diz o mesmo (cor nunca sozinha). */
export function useToneColor(): (tone: StatusView['tone']) => string {
  const colors = useTheme();
  return (tone) =>
    tone === 'attention'
      ? statusColors.attention
      : tone === 'good'
        ? statusColors.good
        : colors.textSecondary;
}

/** Uma linha da tabela (§8.7): nome, valor × meta, barra de %, estado e cobertura. */
export function NutrientRow({ view, onPress }: { view: RowView; onPress: () => void }) {
  const colors = useTheme();
  const toneColor = useToneColor();
  const details = [view.pct, view.coverage].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={view.a11y}
      accessibilityHint={t.nutrientsScreen.rowHint}
      testID={`nutrient-${view.code}`}
      style={({ pressed }) => [
        styles.row,
        { borderTopColor: colors.border },
        pressed && styles.pressed,
      ]}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: colors.text }]}>{view.name}</Text>
        <Text
          style={[
            styles.amount,
            { color: view.status || view.bar ? colors.text : colors.textSecondary },
          ]}>
          {view.amount}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </View>
      {view.bar ? <NutrientBar {...view.bar} /> : null}
      {view.status || details ? (
        <View style={styles.bottom}>
          {view.status ? (
            <View style={styles.status}>
              <MaterialCommunityIcons
                name={view.status.icon}
                size={16}
                color={toneColor(view.status.tone)}
              />
              <Text style={[styles.small, { color: colors.text }]}>{view.status.text}</Text>
            </View>
          ) : null}
          {details ? (
            <Text style={[styles.small, { color: colors.textSecondary }]}>{details}</Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    paddingVertical: spacing.one,
    gap: spacing.half,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  name: { flex: 1, fontSize: fontSize.body, fontWeight: '600' },
  amount: { flexShrink: 1, fontSize: fontSize.small, textAlign: 'right' },
  bottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.two },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.half },
  small: { fontSize: fontSize.small },
});
