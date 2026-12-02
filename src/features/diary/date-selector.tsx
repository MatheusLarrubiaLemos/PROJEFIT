import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays } from '@/core/age';
import type { IsoDate } from '@/core/types';
import { formatDayLabel, formatLongDate } from '@/i18n/format';
import { t } from '@/i18n';
import { CalendarModal } from '@/ui/components/calendar-modal';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing } from '@/ui/theme';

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
      <CalendarModal
        visible={calendarOpen}
        selected={date}
        today={today}
        onSelect={onChange}
        onClose={() => setCalendarOpen(false)}
      />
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
});
