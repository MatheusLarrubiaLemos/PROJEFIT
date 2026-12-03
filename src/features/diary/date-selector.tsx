import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { stepDate } from '@/core/age';
import type { IsoDate } from '@/core/types';
import { formatDayLabel, formatLongDate } from '@/i18n/format';
import { t } from '@/i18n';
import { CalendarModal } from '@/ui/components/calendar-modal';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing } from '@/ui/theme';

/**
 * ◀ Hoje ▶ + calendário (§8.3). `step` 7 anda de semana em semana (Nutrientes, §8.7); o passo para
 * em hoje quando o cruzaria. `dateA11y` diz ao leitor de tela o que a data representa.
 */
export function DateSelector({
  date,
  today,
  onChange,
  step = 1,
  previousLabel = t.diary.previousDay,
  nextLabel = t.diary.nextDay,
  dateA11y = t.diary.dayA11y,
}: {
  date: IsoDate;
  today: IsoDate;
  onChange: (date: IsoDate) => void;
  step?: number;
  previousLabel?: string;
  nextLabel?: string;
  /** Recebe a data por extenso ("3 de dezembro de 2026"). */
  dateA11y?: (longDate: string) => string;
}) {
  const colors = useTheme();
  const [calendarOpen, setCalendarOpen] = useState(false);
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onChange(stepDate(date, -step, today))}
        accessibilityRole="button"
        accessibilityLabel={previousLabel}
        style={styles.arrow}
        testID="day-previous">
        <MaterialCommunityIcons name="chevron-left" size={30} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={() => setCalendarOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${dateA11y(formatLongDate(date))}. ${t.diary.openCalendar}`}
        style={styles.label}
        testID="day-label">
        <MaterialCommunityIcons name="calendar-month-outline" size={20} color={colors.primary} />
        <Text style={[styles.labelText, { color: colors.text }]}>
          {formatDayLabel(date, today)}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange(stepDate(date, step, today))}
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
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
