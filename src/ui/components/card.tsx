import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

interface CardProps extends PropsWithChildren {
  title?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Cartão com cantos de 16 (§8.9) e título opcional anunciado como cabeçalho. */
export function Card({ title, style, children, testID }: CardProps) {
  const colors = useTheme();
  return (
    <View
      testID={testID}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {title ? (
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.two,
    gap: spacing.one,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: fontSize.title, fontWeight: '700' },
});
