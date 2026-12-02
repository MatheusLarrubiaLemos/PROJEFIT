import { useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { t } from '@/i18n';
import { Card } from '@/ui/components/card';
import { Chip } from '@/ui/components/chip';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

import {
  applyWeighReminder,
  getWeighReminder,
  remindersSupported,
  saveWeighReminder,
  type WeighReminder,
} from './weigh-reminder';

/** Lembretes (§8.8): pesagem semanal, com dia e horário. */
export function RemindersCard() {
  const db = useDb();
  const colors = useTheme();
  const reminder = useDbQuery((d) => getWeighReminder(d));
  const [status, setStatus] = useState<string | null>(null);
  const supported = remindersSupported();

  // Uma aplicação por vez, sempre com a configuração mais recente: mudanças rápidas (ligar e
  // desligar, trocar o dia) não deixam um agendamento antigo para trás.
  const latest = useRef<WeighReminder>(reminder);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const applyLatest = async () => {
    const wanted = latest.current;
    try {
      const result = await applyWeighReminder(wanted);
      if (latest.current !== wanted) return; // uma mudança mais nova vai informar
      if (result === 'denied') {
        mutate(db, (d) => saveWeighReminder(d, { ...wanted, enabled: false }));
        setStatus(t.reminders.denied);
      } else if (result === 'scheduled') {
        setStatus(
          t.reminders.scheduled(t.reminders.weekdays[wanted.weekday - 1] ?? '', wanted.time),
        );
      } else setStatus(null);
    } catch {
      if (latest.current !== wanted) return;
      if (wanted.enabled) mutate(db, (d) => saveWeighReminder(d, { ...wanted, enabled: false }));
      setStatus(t.reminders.error);
    }
  };
  const update = (next: WeighReminder) => {
    mutate(db, (d) => saveWeighReminder(d, next));
    latest.current = next;
    queue.current = queue.current.then(applyLatest);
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
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.two },
  label: { flex: 1, fontSize: fontSize.body },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
});
