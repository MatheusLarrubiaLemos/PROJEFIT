import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { enqueueScan } from '@/db/repositories/scan-queue';
import { MealPicker } from '@/features/diary/meal-picker';
import { useProfile } from '@/features/profile/use-profile';
import { AnalyzingView } from '@/features/scanner/components/analyzing-view';
import { ReviewItemCard } from '@/features/scanner/components/review-item-card';
import { ReviewTotalsCard } from '@/features/scanner/components/review-totals-card';
import { SCAN_PICK } from '@/features/scanner/pick';
import { reviewTotals } from '@/features/scanner/review';
import { removeSavedEntries, saveReviewedItems } from '@/features/scanner/save';
import { runScan, useScanSession } from '@/features/scanner/session';
import { formatDayLabel } from '@/i18n/format';
import { t } from '@/i18n';
import { hapticSuccess } from '@/ui/haptics';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';
import { useToast } from '@/ui/toast';

/** Revisar (§7.7): lista já preenchida pela IA; ajustar e salvar com um toque. */
export default function ReviewScanScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const profile = useProfile();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const session = useScanSession();
  const { phase, input, date, meal, scanId, isFood, notes, items, error, autoDone } = session;
  const autoLog = profile?.autoLogScans ?? false;

  // Modo automático (§7.1): salva direto e oferece "Desfazer / Revisar" por 6 s.
  useEffect(() => {
    if (phase !== 'done' || !isFood || items.length === 0 || !autoLog || autoDone) return;
    if (!date || !meal) return;
    useScanSession.getState().markAutoDone();
    const entries = mutate(db, (d) => saveReviewedItems(d, { items, date, meal, scanId }));
    showToast(t.scanner.saved(entries.length, t.diary.meals[meal]), [
      {
        label: t.scanner.undo,
        onPress: () => {
          mutate(db, (d) => removeSavedEntries(d, entries));
          useScanSession.getState().reset();
          showToast(t.scanner.undone);
        },
      },
      {
        label: t.scanner.review,
        onPress: () => {
          mutate(db, (d) => removeSavedEntries(d, entries));
          router.push('/scanner/revisar');
        },
      },
    ]);
    router.dismissTo('/');
  }, [phase, isFood, items, autoLog, autoDone, date, meal, scanId, db, showToast]);

  if (!profile) return null;

  if (phase === 'idle' || !input || !date || !meal) {
    return (
      <Screen testID="review-screen">
        <Text style={[styles.text, { color: colors.textSecondary }]}>{t.scanner.emptyItems}</Text>
        <Button label={t.scanner.newPhoto} onPress={() => router.replace('/scanner')} />
      </Screen>
    );
  }

  const retry = () => void runScan(db, input, { date, meal });
  const searchInstead = () =>
    router.replace({ pathname: '/diario/buscar', params: { date, meal } });
  /** Modo texto: volta ao texto enviado, para corrigir. Modo foto: descrever em vez de fotografar. */
  const describeAgain = () =>
    router.replace({
      pathname: '/scanner/descrever',
      params: input.mode === 'text' ? { date, meal, text: input.text } : { date, meal },
    });

  if (phase === 'analyzing') {
    return (
      <Screen testID="review-screen">
        <AnalyzingView input={input} />
      </Screen>
    );
  }

  if (phase === 'error') {
    return (
      <Screen testID="review-screen">
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {t.scanner.errorTitle}
        </Text>
        <Banner
          message={error?.message ?? t.scanner.errors.ai_error}
          tone="warning"
          testID="review-error"
        />
        <Button label={t.scanner.retry} onPress={retry} testID="review-retry" />
        {input.mode === 'photo' ? (
          <Button
            label={t.scanner.queue.later}
            variant="secondary"
            onPress={() => {
              // Foto que já veio da fila continua lá (não duplica).
              if (!input.queueId) {
                mutate(db, (d) =>
                  enqueueScan(d, {
                    date,
                    meal,
                    imageBase64: input.image.data,
                    width: input.width ?? 0,
                    height: input.height ?? 0,
                  }),
                );
              }
              showToast(t.scanner.queue.queued);
              useScanSession.getState().reset();
              router.dismissTo('/');
            }}
            accessibilityHint={t.scanner.queue.laterHint}
            testID="review-queue"
          />
        ) : null}
        <Button label={t.scanner.searchInstead} variant="secondary" onPress={searchInstead} />
        {input.mode === 'photo' ? (
          <Button label={t.scanner.newPhoto} variant="ghost" onPress={() => router.back()} />
        ) : (
          <Button
            label={t.scanner.editDescription}
            variant="ghost"
            onPress={describeAgain}
            testID="review-edit-text"
          />
        )}
      </Screen>
    );
  }

  if (!isFood) {
    return (
      <Screen testID="review-screen">
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {t.scanner.notFoodTitle}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {input.mode === 'photo' ? t.scanner.notFoodText : t.scanner.notFoodTextDescribe}
        </Text>
        {notes.map((note) => (
          <Banner key={note} message={note} />
        ))}
        {input.mode === 'photo' ? (
          <Button
            label={t.scanner.newPhoto}
            onPress={() => router.back()}
            testID="review-new-photo"
          />
        ) : (
          <Button
            label={t.scanner.editDescription}
            onPress={describeAgain}
            testID="review-edit-text"
          />
        )}
        <Button label={t.scanner.searchInstead} variant="secondary" onPress={searchInstead} />
        {input.mode === 'photo' ? (
          <Button label={t.scanner.describeInstead} variant="ghost" onPress={describeAgain} />
        ) : null}
      </Screen>
    );
  }

  const save = once(() => {
    const entries = mutate(db, (d) => saveReviewedItems(d, { items, date, meal, scanId }));
    hapticSuccess();
    showToast(t.scanner.saved(entries.length, t.diary.meals[meal]));
    useScanSession.getState().reset();
    router.dismissTo('/');
  });

  return (
    <Screen
      testID="review-screen"
      footer={
        <Button
          label={t.scanner.save}
          onPress={save}
          disabled={items.length === 0}
          testID="review-save"
        />
      }>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {formatDayLabel(date, today)}
      </Text>
      <MealPicker
        value={meal}
        onChange={(m) => session.setMeal(m)}
        snacksEnabled={profile.mealsConfig.snacksEnabled}
      />
      {notes.length > 0 ? (
        <Card title={t.scanner.notesTitle} testID="review-notes">
          {notes.map((note) => (
            <Text key={note} style={[styles.text, { color: colors.text }]}>
              {note}
            </Text>
          ))}
        </Card>
      ) : null}
      <View style={styles.items}>
        {items.map((item) => (
          <ReviewItemCard
            key={item.key}
            item={item}
            onStep={(delta) => session.step(item.key, delta)}
            onSetAmount={(amount) => session.setItemAmount(item.key, amount)}
            onMultiply={(factor) => session.multiply(item.key, factor)}
            onSwap={(foodId) => session.swap(item.key, foodId)}
            onRemove={() => session.remove(item.key)}
          />
        ))}
        {items.length === 0 ? (
          <Text style={[styles.text, { color: colors.textSecondary }]} testID="review-empty">
            {t.scanner.emptyItems}
          </Text>
        ) : null}
      </View>
      <Button
        label={t.scanner.addItem}
        variant="secondary"
        onPress={() => router.push({ pathname: '/diario/buscar', params: { pick: SCAN_PICK } })}
        testID="review-add-item"
      />
      {items.length > 0 ? <ReviewTotalsCard totals={reviewTotals(items)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body },
  text: { fontSize: fontSize.body, lineHeight: 22 },
  items: { gap: spacing.two },
});
