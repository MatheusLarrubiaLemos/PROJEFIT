import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MEALS, type Meal } from '@/core/meals';
import { defaultWaterGoalMl } from '@/core/targets';
import type { IsoDate } from '@/core/types';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { countQueue } from '@/db/repositories/scan-queue';
import type { LogEntry } from '@/db/schema';
import { addWaterMl, removeEntry, restoreEntry, undoLastWater } from '@/features/diary/actions';
import { CalorieCard } from '@/features/diary/calorie-card';
import { CompleteDayCard } from '@/features/diary/complete-day-card';
import { DateSelector } from '@/features/diary/date-selector';
import { DayPieCard } from '@/features/diary/day-pie-card';
import { HighlightsCard } from '@/features/diary/highlights-card';
import { MealSection } from '@/features/diary/meal-section';
import { useDiaryDay } from '@/features/diary/use-diary';
import { WaterCard } from '@/features/diary/water-card';
import { useProfileOverview } from '@/features/profile/use-profile';
import { t } from '@/i18n';
import { ActionRow } from '@/ui/components/action-row';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';
import { ToastHost, useToast } from '@/ui/toast';

/** Hoje (§8.3): data, calorias, pizza, refeições, água e destaques. Tudo local (offline). */
export default function TodayScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  // `null` = acompanha o dia de hoje (vira à meia-noite); senão, o dia escolhido.
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const date = picked ?? today;
  const overview = useProfileOverview();
  const { entries, summary, waterMl } = useDiaryDay(date);
  const showToast = useToast((s) => s.show);
  const queued = useDbQuery((d) => countQueue(d));
  if (!overview) return null;
  const { profile, targets } = overview;

  // "Lanches" desligado some, a não ser que o dia já tenha lanches registrados.
  const meals = MEALS.filter(
    (meal) =>
      meal !== 'snack' || profile.mealsConfig.snacksEnabled || summary.meals.snack.count > 0,
  );
  const openAdd = (meal: Meal) =>
    router.push({ pathname: '/diario/adicionar', params: { date, meal } });
  const edit = (entry: LogEntry) =>
    router.push({ pathname: '/diario/item/[id]', params: { id: entry.id } });
  const remove = (entry: LogEntry) => {
    mutate(db, (d) => removeEntry(d, entry.id));
    showToast(t.diary.deleted(entry.name), {
      label: t.diary.undo,
      onPress: () => mutate(db, (d) => restoreEntry(d, entry)),
    });
  };

  return (
    <View style={styles.flex}>
      <Screen testID="today-screen">
        <DateSelector
          date={date}
          today={today}
          onChange={(d) => setPicked(d === today ? null : d)}
        />
        {queued > 0 ? (
          <ActionRow
            icon="image-multiple-outline"
            title={t.scanner.queue.banner(queued)}
            description={t.scanner.queue.bannerHint}
            onPress={() => router.push('/scanner/fila')}
            testID="queue-banner"
          />
        ) : null}
        <CalorieCard consumedKcal={summary.kcal} targetKcal={targets?.calories.kcal ?? null} />
        <DayPieCard summary={summary} macroGoals={targets?.macros ?? null} />
        {meals.map((meal) => (
          <MealSection
            key={meal}
            meal={meal}
            entries={entries.filter((e) => e.meal === meal)}
            kcal={summary.meals[meal].kcal}
            onAdd={() => openAdd(meal)}
            onEdit={edit}
            onDelete={remove}
          />
        ))}
        <WaterCard
          totalMl={waterMl}
          goalMl={targets?.waterMl ?? profile.waterGoalMl ?? defaultWaterGoalMl(profile.sex)}
          onAdd={(ml) => mutate(db, (d) => addWaterMl(d, date, ml))}
          onUndo={() => mutate(db, (d) => undoLastWater(d, date))}
        />
        {targets ? <HighlightsCard summary={summary} targets={targets} /> : null}
        <CompleteDayCard date={date} hasItems={entries.length > 0} />
        <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>{t.disclaimer}</Text>
      </Screen>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disclaimer: { fontSize: fontSize.caption, textAlign: 'center', paddingHorizontal: spacing.two },
});
