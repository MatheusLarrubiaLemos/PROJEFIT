import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import type { IconName } from '@/ui/components/tab-bar-icon';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

interface ScreenPlaceholderProps {
  title: string;
  description: string;
  icon: IconName;
  /** Conteúdo extra abaixo do card (ex.: menu de desenvolvimento). */
  children?: ReactNode;
}

/** Tela provisória das abas (Fase 0): título, ícone e o que a tela vai mostrar. */
export function ScreenPlaceholder({ title, description, icon, children }: ScreenPlaceholderProps) {
  const colors = useTheme();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}>
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        accessible
        accessibilityLabel={`${title}. ${t.placeholders.comingSoon}. ${description}`}>
        <MaterialCommunityIcons name={icon} size={40} color={colors.primary} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        <Text style={[styles.badge, { color: colors.primary, borderColor: colors.primary }]}>
          {t.placeholders.comingSoon}
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
      </View>
      {children}
      <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>{t.disclaimer}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.two,
    gap: spacing.two,
  },
  card: {
    alignItems: 'center',
    gap: spacing.one,
    padding: spacing.three,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: fontSize.headline,
    fontWeight: '700',
  },
  badge: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  description: {
    fontSize: fontSize.body,
    textAlign: 'center',
    lineHeight: 22,
  },
  disclaimer: {
    fontSize: fontSize.caption,
    textAlign: 'center',
    paddingHorizontal: spacing.two,
  },
});
