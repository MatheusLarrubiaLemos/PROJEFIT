import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Linha de ação com ícone, título e descrição (menus como "+ Adicionar"). */
export function ActionRow({
  icon,
  title,
  description,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  description?: string;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={description ? `${title}. ${description}` : title}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <MaterialCommunityIcons name={icon} size={26} color={colors.primary} />
      <View style={styles.texts}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {description ? (
          <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
        ) : null}
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.two,
    minHeight: minTouchTarget + 12,
    padding: spacing.two,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.body, fontWeight: '600' },
  description: { fontSize: fontSize.small },
});
