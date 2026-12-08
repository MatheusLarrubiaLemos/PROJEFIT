import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Rótulo para o leitor de tela, quando o texto visível sozinho não basta. */
  accessibilityLabel?: string;
  testID?: string;
}

/** Opção compacta (rádio): borda e fundo na cor primária quando escolhida. */
export function Chip({ label, selected, onPress, accessibilityLabel, testID }: ChipProps) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primary : colors.surface,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <Text
        style={[
          styles.label,
          { color: selected ? colors.onPrimary : colors.text },
          selected && styles.selected,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.two,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: fontSize.small },
  selected: { fontWeight: '700' },
});
