import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

/** Barra de progresso do onboarding (§8.2): "Etapa 2 de 7". */
export function ProgressSteps({
  step,
  total,
  label,
}: {
  step: number;
  total: number;
  label: string;
}) {
  const colors = useTheme();
  const pct = Math.max(0, Math.min(1, step / total));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: step }}
      style={styles.wrapper}>
      <Text style={[styles.text, { color: colors.textSecondary }]}>{label}</Text>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.half },
  text: { fontSize: fontSize.caption },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
});
