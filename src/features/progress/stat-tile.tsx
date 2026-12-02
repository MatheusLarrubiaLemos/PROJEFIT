import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

/** Número de destaque com rótulo (cards do Progresso, §8.6). */
export function StatTile({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID?: string;
}) {
  const colors = useTheme();
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      testID={testID}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: 140,
    padding: spacing.two,
    gap: spacing.half,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: fontSize.small },
  value: { fontSize: fontSize.title, fontWeight: '700' },
});
