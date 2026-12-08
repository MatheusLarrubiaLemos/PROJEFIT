import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

interface SegmentedControlProps<K extends string> {
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  accessibilityLabel: string;
  testID?: string;
}

/** Controle segmentado (abas pequenas): o selecionado fica em destaque e em negrito. */
export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
}: SegmentedControlProps<K>) {
  const colors = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
      testID={testID}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            testID={testID ? `${testID}-${option.key}` : undefined}
            style={[
              styles.segment,
              selected && { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Text
              numberOfLines={2}
              style={[
                styles.label,
                { color: selected ? colors.text : colors.textSecondary },
                selected && styles.selectedLabel,
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.md,
    padding: spacing.half,
    gap: spacing.half,
  },
  segment: {
    flex: 1,
    minHeight: minTouchTarget - 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    // Pouco recuo: 4 opções a 360 dp ("Favoritos") cabem sem quebrar a palavra.
    paddingHorizontal: spacing.half,
  },
  label: { fontSize: fontSize.small, textAlign: 'center' },
  selectedLabel: { fontWeight: '700' },
});
