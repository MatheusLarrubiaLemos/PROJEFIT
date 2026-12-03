import { router } from 'expo-router';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { useDiaryTarget } from '@/features/diary/params';
import { draftFromLabel, type ValidDraft } from '@/features/foods/food-draft';
import { FoodForm } from '@/features/foods/food-form';
import { createFood } from '@/features/foods/save-food';
import { useProfile } from '@/features/profile/use-profile';
import { runLabelScan, useLabelSession } from '@/features/scanner/label-session';
import { FROM_SCANNER } from '@/features/scanner/pick';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Screen } from '@/ui/components/screen';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

/**
 * Rótulo fotografado (§7.9): leitura pela IA → alimento `label:<uuid>` editável, conferido com a
 * embalagem antes de salvar (aviso ao vivo se as calorias não baterem com os macros).
 */
export default function LabelScanScreen() {
  const db = useDb();
  const colors = useTheme();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  const once = useOnce();
  const { phase, attempt, input, label, error } = useLabelSession();

  const manual = () =>
    router.replace({
      pathname: '/diario/novo-alimento',
      params: {
        date: target.date,
        meal: target.meal,
        from: FROM_SCANNER,
        ...(input?.barcode ? { barcode: input.barcode } : {}),
      },
    });

  const save = once((draft: ValidDraft) => {
    const food = mutate(db, (d) => createFood(d, draft, 'label'));
    router.replace({
      pathname: '/diario/alimento/[id]',
      params: { id: food.id, date: target.date, meal: target.meal, from: FROM_SCANNER },
    });
  });

  if (phase === 'idle' || !input) {
    return (
      <Screen testID="label-screen">
        <Text style={[styles.text, { color: colors.textSecondary }]}>{t.labelScan.empty}</Text>
        <Button label={t.labelScan.newPhoto} onPress={() => router.back()} />
      </Screen>
    );
  }

  if (phase === 'analyzing') {
    return (
      <Screen testID="label-screen">
        <Image
          source={{ uri: input.previewUri }}
          style={[styles.photo, { backgroundColor: colors.surfaceAlt }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
        <View
          style={styles.status}
          accessibilityLiveRegion="polite"
          accessible
          testID="label-analyzing">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>{t.labelScan.analyzing}</Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t.labelScan.analyzingHint}
          </Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'error' || !label || !label.legible) {
    const failed = phase === 'error' || !label;
    return (
      <Screen testID="label-screen">
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {failed ? t.labelScan.errorTitle : t.labelScan.illegibleTitle}
        </Text>
        {failed ? (
          <Banner
            message={error?.message ?? t.scanner.errors.ai_error}
            tone="warning"
            testID="label-error"
          />
        ) : (
          <Text style={[styles.text, { color: colors.textSecondary }]} testID="label-illegible">
            {t.labelScan.illegibleText}
          </Text>
        )}
        {failed ? (
          <Button
            label={t.labelScan.retry}
            onPress={() => void runLabelScan(db, input)}
            testID="label-retry"
          />
        ) : null}
        <Button
          label={t.labelScan.newPhoto}
          variant={failed ? 'secondary' : 'primary'}
          onPress={() => router.back()}
          testID="label-new-photo"
        />
        <Button
          label={t.labelScan.fillManually}
          variant="ghost"
          onPress={manual}
          testID="label-manual"
        />
      </Screen>
    );
  }

  return (
    <FoodForm
      // Outra leitura (tentar de novo) recomeça o formulário.
      key={attempt}
      initial={draftFromLabel(label, input.barcode)}
      submitLabel={t.foodForm.save}
      onSubmit={save}
      header={<Banner message={t.labelScan.reviewHint} testID="label-review-hint" />}
    />
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 200, borderRadius: radius.card },
  status: { alignItems: 'center', gap: spacing.one, paddingVertical: spacing.one },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  text: { fontSize: fontSize.body },
});
