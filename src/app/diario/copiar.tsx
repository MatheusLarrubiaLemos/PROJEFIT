import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays } from '@/core/age';
import { summarizeDay } from '@/core/diary';
import { MEALS } from '@/core/meals';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { listLogByDate } from '@/db/repositories/log';
import { copyMeal } from '@/features/diary/actions';
import { DateSelector } from '@/features/diary/date-selector';
import { useDiaryTarget } from '@/features/diary/params';
import { toDiaryItem } from '@/features/diary/use-diary';
import { useProfile } from '@/features/profile/use-profile';
import { formatDayLabel, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Screen } from '@/ui/components/screen';
import { hapticSuccess } from '@/ui/haptics';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';
import { useToast } from '@/ui/toast';

/**
 * Copiar refeição (Fase 9): escolhe o dia (ontem, de início) e toca na refeição; os itens dela
 * entram na refeição de destino, como itens novos.
 */
export default function CopyMealScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const profile = useProfile();
  const { date, meal } = useDiaryTarget(profile?.mealsConfig);
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const c = t.diary.copyMeal;
  const [source, setSource] = useState(() => addDays(date, -1));
  const entries = useDbQuery((d) => listLogByDate(d, source), source);
  const summary = summarizeDay(entries.map(toDiaryItem));
  const meals = MEALS.filter((m) => summary.meals[m].count > 0);

  const copy = once((from: (typeof MEALS)[number]) => {
    const n = mutate(db, (d) => copyMeal(d, { date: source, meal: from }, { date, meal }));
    hapticSuccess();
    showToast(c.copied(n));
    router.back();
  });

  return (
    <Screen testID="copy-meal-screen">
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {`${t.diary.meals[meal]} · ${formatDayLabel(date, today)}`}
      </Text>
      <Text style={[styles.label, { color: colors.text }]}>{c.from}</Text>
      <DateSelector date={source} today={today} onChange={setSource} />
      {meals.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary }]} testID="copy-meal-empty">
          {c.empty}
        </Text>
      ) : (
        <View style={styles.list}>
          {meals.map((m) => {
            const info = summary.meals[m];
            const text = t.diary.savedMeals.summary(info.count, formatNumber(info.kcal, 0));
            return (
              <Pressable
                key={m}
                onPress={() => copy(m)}
                accessibilityRole="button"
                accessibilityLabel={c.mealA11y(t.diary.meals[m], text)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                testID={`copy-meal-${m}`}>
                <Text style={[styles.name, { color: colors.text }]}>{t.diary.meals[m]}</Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={2}>
                  {entries
                    .filter((e) => e.meal === m)
                    .map((e) => e.name)
                    .join(', ')}
                </Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>{text}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: fontSize.body },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  empty: { fontSize: fontSize.body, textAlign: 'center', paddingVertical: spacing.three },
  list: { gap: spacing.one },
  row: {
    minHeight: minTouchTarget + 12,
    padding: spacing.two,
    gap: spacing.half,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  name: { fontSize: fontSize.body, fontWeight: '600' },
  meta: { fontSize: fontSize.small },
});
