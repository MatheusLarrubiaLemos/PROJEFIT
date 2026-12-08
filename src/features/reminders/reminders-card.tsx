import { useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { MEALS, type Meal } from '@/core/meals';
import { t } from '@/i18n';
import { Card } from '@/ui/components/card';
import { Chip } from '@/ui/components/chip';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

import {
  applyMealReminders,
  DEFAULT_MEAL_REMINDERS,
  getMealReminders,
  MEAL_REMINDER_TIMES,
  saveMealReminders,
  type MealReminders,
} from './meal-reminders';
import {
  applyWeighReminder,
  getWeighReminder,
  remindersSupported,
  saveWeighReminder,
  type ReminderResult,
  type WeighReminder,
} from './weigh-reminder';

/**
 * Uma aplicação por vez, sempre com a configuração mais recente: mudanças rápidas (ligar e
 * desligar, trocar o dia) não deixam um agendamento antigo para trás.
 */
function useSerialApply<T>(
  apply: (value: T) => Promise<ReminderResult>,
  onResult: (value: T, result: ReminderResult | 'error') => void,
  initial: T,
) {
  const latest = useRef<T>(initial);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const run = async () => {
    const wanted = latest.current;
    let result: ReminderResult | 'error';
    try {
      result = await apply(wanted);
    } catch {
      result = 'error';
    }
    if (latest.current !== wanted) return; // uma mudança mais nova vai informar
    onResult(wanted, result);
  };
  return (next: T) => {
    latest.current = next;
    queue.current = queue.current.then(run);
  };
}

/** Lembretes (§8.8): pesagem semanal, com dia e horário. */
export function RemindersCard({ snacksEnabled = true }: { snacksEnabled?: boolean }) {
  const db = useDb();
  const colors = useTheme();
  const reminder = useDbQuery((d) => getWeighReminder(d));
  const [status, setStatus] = useState<string | null>(null);
  const supported = remindersSupported();

  const schedule = useSerialApply(
    (r: WeighReminder) => applyWeighReminder(r),
    (wanted, result) => {
      if (result === 'denied') {
        mutate(db, (d) => saveWeighReminder(d, { ...wanted, enabled: false }));
        setStatus(t.reminders.denied);
      } else if (result === 'error') {
        if (wanted.enabled) mutate(db, (d) => saveWeighReminder(d, { ...wanted, enabled: false }));
        setStatus(t.reminders.error);
      } else if (result === 'scheduled') {
        setStatus(
          t.reminders.scheduled(t.reminders.weekdays[wanted.weekday - 1] ?? '', wanted.time),
        );
      } else setStatus(null);
    },
    reminder,
  );
  const update = (next: WeighReminder) => {
    mutate(db, (d) => saveWeighReminder(d, next));
    schedule(next);
  };

  return (
    <Card title={t.reminders.title} testID="reminders-card">
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.text }]}>{t.reminders.weighToggle}</Text>
        <Switch
          value={supported && reminder.enabled}
          disabled={!supported}
          onValueChange={(enabled) => {
            update({ ...reminder, enabled });
          }}
          accessibilityLabel={t.reminders.weighToggle}
          testID="weigh-reminder-switch"
        />
      </View>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {supported ? t.reminders.weighHint : t.reminders.unsupported}
      </Text>
      {supported && reminder.enabled ? (
        <>
          <Text style={[styles.label, { color: colors.text }]}>{t.reminders.weekdayLabel}</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {t.reminders.weekdays.map((day, i) => (
              <Chip
                key={day}
                label={day}
                selected={reminder.weekday === i + 1}
                onPress={() => {
                  update({ ...reminder, weekday: i + 1 });
                }}
                testID={`reminder-day-${i + 1}`}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: colors.text }]}>{t.reminders.timeLabel}</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {t.reminders.times.map((time) => (
              <Chip
                key={time}
                label={time}
                selected={reminder.time === time}
                onPress={() => {
                  update({ ...reminder, time });
                }}
                testID={`reminder-time-${time}`}
              />
            ))}
          </View>
        </>
      ) : null}
      {status ? (
        <Text
          style={[styles.hint, { color: colors.text }]}
          accessibilityLiveRegion="polite"
          testID="reminder-status">
          {status}
        </Text>
      ) : null}
      {supported ? <MealRemindersSection snacksEnabled={snacksEnabled} /> : null}
    </Card>
  );
}

/** Lembretes de refeição: para cada refeição, "sem lembrete" ou um dos horários. */
function MealRemindersSection({ snacksEnabled }: { snacksEnabled: boolean }) {
  const db = useDb();
  const colors = useTheme();
  const reminders = useDbQuery((d) => getMealReminders(d));
  const [status, setStatus] = useState<string | null>(null);
  const schedule = useSerialApply(
    (r: MealReminders) => applyMealReminders(r),
    (wanted, result) => {
      if (result === 'denied' || result === 'error') {
        mutate(db, (d) => saveMealReminders(d, DEFAULT_MEAL_REMINDERS));
        setStatus(result === 'denied' ? t.reminders.denied : t.reminders.error);
      } else setStatus(result === 'scheduled' ? t.reminders.mealScheduled : null);
    },
    reminders,
  );
  const set = (meal: Meal, time: string | null) => {
    const next = { ...reminders, [meal]: time };
    mutate(db, (d) => saveMealReminders(d, next));
    schedule(next);
  };
  const meals = MEALS.filter((m) => m !== 'snack' || snacksEnabled || reminders.snack !== null);

  return (
    <View style={styles.section} testID="meal-reminders">
      <Text accessibilityRole="header" style={[styles.label, { color: colors.text }]}>
        {t.reminders.mealTitle}
      </Text>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{t.reminders.mealHint}</Text>
      {meals.map((meal) => {
        const name = t.diary.meals[meal];
        return (
          <View key={meal} style={styles.mealRow}>
            <Text style={[styles.mealName, { color: colors.text }]}>{name}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={name}>
              <Chip
                label={t.reminders.mealOff}
                selected={reminders[meal] === null}
                onPress={() => set(meal, null)}
                accessibilityLabel={t.reminders.mealOffA11y(name)}
                testID={`meal-reminder-${meal}-off`}
              />
              {MEAL_REMINDER_TIMES[meal].map((time) => (
                <Chip
                  key={time}
                  label={time}
                  selected={reminders[meal] === time}
                  onPress={() => set(meal, time)}
                  accessibilityLabel={t.reminders.mealTimeA11y(name, time)}
                  testID={`meal-reminder-${meal}-${time}`}
                />
              ))}
            </View>
          </View>
        );
      })}
      {status ? (
        <Text
          style={[styles.hint, { color: colors.text }]}
          accessibilityLiveRegion="polite"
          testID="meal-reminder-status">
          {status}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.two },
  label: { flex: 1, fontSize: fontSize.body },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  section: { gap: spacing.one, marginTop: spacing.two },
  mealRow: { gap: spacing.half },
  mealName: { fontSize: fontSize.small, fontWeight: '600' },
});
