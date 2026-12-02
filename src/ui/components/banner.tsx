import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

interface BannerProps {
  message: string;
  tone?: 'info' | 'warning' | 'danger';
  testID?: string;
}

/** Aviso com ícone + texto (cor nunca sozinha). */
export function Banner({ message, tone = 'info', testID }: BannerProps) {
  const colors = useTheme();
  const accent =
    tone === 'danger' ? colors.danger : tone === 'warning' ? colors.warning : colors.primary;
  const icon = tone === 'info' ? 'information-outline' : 'alert-outline';
  return (
    <View
      testID={testID}
      accessibilityRole={tone === 'info' ? 'text' : 'alert'}
      style={[styles.banner, { borderColor: accent, backgroundColor: colors.surface }]}>
      <MaterialCommunityIcons name={icon} size={20} color={accent} />
      <Text style={[styles.text, { color: colors.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    gap: spacing.one,
    padding: spacing.two,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, fontSize: fontSize.small, lineHeight: 20 },
});
