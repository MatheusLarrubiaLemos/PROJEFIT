import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays } from '@/core/age';
import type { IsoDate } from '@/core/types';
import { formatDayLabel, formatLongDate } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Calendar } from '@/ui/components/calendar';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

/** ◀ Hoje ▶ + calendário (§8.3). */
export function DateSelector({
  date,
  today,
  onChange,
}: {
  date: IsoDate;
  today: IsoDate;
  onChange: (date: IsoDate) => void;
}) {
  const colors = useTheme();
  const [calendarOpen, setCalendarOpen] = useState(false);
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onChange(addDays(date, -1))}
        accessibilityRole="button"
        accessibilityLabel={t.diary.previousDay}
        style={styles.arrow}
        testID="day-previous">
        <MaterialCommunityIcons name="chevron-left" size={30} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={() => setCalendarOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${t.diary.dayA11y(formatLongDate(date))}. ${t.diary.openCalendar}`}
        style={styles.label}
        testID="day-label">
        <MaterialCommunityIcons name="calendar-month-outline" size={20} color={colors.primary} />
        <Text style={[styles.labelText, { color: colors.text }]}>
          {formatDayLabel(date, today)}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange(addDays(date, 1))}
        accessibilityRole="button"
        accessibilityLabel={t.diary.nextDay}
        style={styles.arrow}
        testID="day-next">
        <MaterialCommunityIcons name="chevron-right" size={30} color={colors.text} />
      </Pressable>
      <Modal
        visible={calendarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarOpen(false)}>
        <View style={styles.backdrop}>
          {/* Fundo clicável como irmão da folha (botão dentro de botão é HTML inválido na web). */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCalendarOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t.common.close}
          />
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
              {t.diary.calendarTitle}
            </Text>
            <Calendar
              selected={date}
              today={today}
              onSelect={(d) => {
                setCalendarOpen(false);
                onChange(d);
              }}
            />
            {date !== today ? (
              <Button
                label={t.diary.goToday}
                variant="secondary"
                onPress={() => {
                  setCalendarOpen(false);
                  onChange(today);
                }}
              />
            ) : null}
            <Button label={t.common.close} variant="ghost" onPress={() => setCalendarOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget,
  },
  labelText: { fontSize: fontSize.title, fontWeight: '700' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.two,
  },
  sheet: { borderRadius: radius.card, padding: spacing.two, gap: spacing.one },
  title: { fontSize: fontSize.title, fontWeight: '700' },
});
