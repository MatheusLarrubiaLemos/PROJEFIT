import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

import type { ScanInputDraft } from '../session';

/** Durante a análise (§8.4): a foto (ou o texto), indicador animado e o esqueleto da lista. */
export function AnalyzingView({ input }: { input: ScanInputDraft | null }) {
  const colors = useTheme();
  return (
    <View style={styles.wrapper} testID="review-analyzing">
      {input?.mode === 'photo' ? (
        <Image
          source={{ uri: input.previewUri }}
          style={[styles.photo, { backgroundColor: colors.surfaceAlt }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : input?.mode === 'text' ? (
        <View style={[styles.quote, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.quoteText, { color: colors.text }]}>{`“${input.text}”`}</Text>
        </View>
      ) : null}
      <View style={styles.status} accessibilityLiveRegion="polite" accessible>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>{t.scanner.analyzing}</Text>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t.scanner.analyzingHint}
        </Text>
      </View>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[styles.skeleton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          importantForAccessibility="no-hide-descendants">
          <View style={[styles.line, styles.lineWide, { backgroundColor: colors.surfaceAlt }]} />
          <View style={[styles.line, styles.lineHalf, { backgroundColor: colors.surfaceAlt }]} />
          <View style={[styles.line, styles.lineShort, { backgroundColor: colors.surfaceAlt }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.two },
  photo: { width: '100%', height: 200, borderRadius: radius.card },
  quote: { borderRadius: radius.card, padding: spacing.two },
  quoteText: { fontSize: fontSize.body, fontStyle: 'italic' },
  status: { alignItems: 'center', gap: spacing.one, paddingVertical: spacing.one },
  title: { fontSize: fontSize.title, fontWeight: '700', textAlign: 'center' },
  hint: { fontSize: fontSize.small, textAlign: 'center' },
  skeleton: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.two,
    gap: spacing.one,
  },
  line: { height: 12, borderRadius: radius.sm },
  lineWide: { width: '70%' },
  lineHalf: { width: '45%' },
  lineShort: { width: '30%' },
});
