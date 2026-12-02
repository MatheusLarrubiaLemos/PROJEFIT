import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IsoDate } from '@/core/types';
import { formatLongDate, MONTHS } from '@/i18n/format';
import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

const pad = (n: number) => String(n).padStart(2, '0');

/** Mês em grade (domingo primeiro), com hoje marcado e o dia escolhido em destaque. */
export function Calendar({
  selected,
  today,
  onSelect,
}: {
  selected: IsoDate;
  today: IsoDate;
  onSelect: (date: IsoDate) => void;
}) {
  const colors = useTheme();
  const [month, setMonth] = useState(() => {
    const [y, m] = selected.split('-').map(Number) as [number, number];
    return { y, m };
  });
  const shift = (delta: number) =>
    setMonth(({ y, m }) => {
      const date = new Date(y, m - 1 + delta, 1);
      return { y: date.getFullYear(), m: date.getMonth() + 1 };
    });

  const firstWeekday = new Date(month.y, month.m - 1, 1).getDay();
  const daysInMonth = new Date(month.y, month.m, 0).getDate();
  const cells: (IsoDate | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month.y}-${pad(month.m)}-${pad(i + 1)}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  return (
    <View style={styles.wrapper} testID="calendar">
      <View style={styles.header}>
        <Pressable
          onPress={() => shift(-1)}
          accessibilityRole="button"
          accessibilityLabel={t.diary.previousMonth}
          style={styles.navButton}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.monthLabel, { color: colors.text }]}>
          {t.diary.monthYear(MONTHS[month.m - 1] ?? '', month.y)}
        </Text>
        <Pressable
          onPress={() => shift(1)}
          accessibilityRole="button"
          accessibilityLabel={t.diary.nextMonth}
          style={styles.navButton}
          testID="calendar-next-month">
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.text} />
        </Pressable>
      </View>
      <View
        style={styles.row}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {t.diary.weekdaysShort.map((d, i) => (
          <Text key={i} style={[styles.weekday, { color: colors.textSecondary }]}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.row}>
          {week.map((date, i) => {
            if (!date) return <View key={i} style={styles.cell} />;
            const isSelected = date === selected;
            const isToday = date === today;
            return (
              <Pressable
                key={date}
                onPress={() => onSelect(date)}
                accessibilityRole="button"
                accessibilityLabel={formatLongDate(date)}
                accessibilityState={{ selected: isSelected }}
                testID={`calendar-day-${date}`}
                style={[
                  styles.cell,
                  styles.day,
                  isSelected && { backgroundColor: colors.primary },
                  isToday && !isSelected && { borderColor: colors.primary, borderWidth: 2 },
                ]}>
                <Text
                  style={[
                    styles.dayText,
                    { color: isSelected ? colors.onPrimary : colors.text },
                    (isSelected || isToday) && styles.bold,
                  ]}>
                  {Number(date.slice(8))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.half },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontSize: fontSize.body, fontWeight: '700' },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: fontSize.caption },
  cell: { flex: 1, minHeight: minTouchTarget, margin: 1 },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  dayText: { fontSize: fontSize.body },
  bold: { fontWeight: '700' },
});
