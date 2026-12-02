import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

interface ChoiceCardProps {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Texto curto no canto (ex.: "recomendado"). */
  badge?: string;
  testID?: string;
}

/** Opção selecionável (grupo de rádio): título, descrição e estado anunciados ao leitor de tela. */
export function ChoiceCard({
  title,
  description,
  selected,
  onPress,
  disabled = false,
  badge,
  testID,
}: ChoiceCardProps) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={[title, badge, description].filter(Boolean).join('. ')}
      testID={testID}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 2 : 1,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
      ]}>
      <View style={styles.header}>
        <View
          style={[styles.radio, { borderColor: selected ? colors.primary : colors.textSecondary }]}>
          {selected ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {badge ? (
          <Text style={[styles.badge, { color: colors.primary, borderColor: colors.primary }]}>
            {badge}
          </Text>
        ) : null}
      </View>
      {description ? (
        <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: minTouchTarget,
    padding: spacing.two,
    borderRadius: radius.card,
    gap: spacing.half,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { flex: 1, fontSize: fontSize.body, fontWeight: '600' },
  badge: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
  },
  description: { fontSize: fontSize.small, lineHeight: 20, marginLeft: 30 },
});
