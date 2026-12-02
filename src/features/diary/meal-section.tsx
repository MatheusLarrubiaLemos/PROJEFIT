import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Meal } from '@/core/meals';
import type { LogEntry } from '@/db/schema';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Card } from '@/ui/components/card';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing } from '@/ui/theme';

import { EntryRow } from './entry-row';

/** Uma refeição do dia (§8.3): subtotal, itens e "+ Adicionar". */
export function MealSection({
  meal,
  entries,
  kcal,
  onAdd,
  onEdit,
  onDelete,
}: {
  meal: Meal;
  entries: LogEntry[];
  kcal: number;
  onAdd: () => void;
  onEdit: (entry: LogEntry) => void;
  onDelete: (entry: LogEntry) => void;
}) {
  const colors = useTheme();
  return (
    <Card testID={`meal-${meal}`}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {t.diary.meals[meal]}
        </Text>
        <Text
          style={[styles.subtotal, { color: colors.textSecondary }]}
          testID={`meal-${meal}-kcal`}>
          {`${formatNumber(kcal, 0)} kcal`}
        </Text>
      </View>
      {entries.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary }]}>{t.diary.mealEmpty}</Text>
      ) : (
        <View style={[styles.list, { borderTopColor: colors.border }]}>
          {entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              onEdit={() => onEdit(entry)}
              onDelete={() => onDelete(entry)}
            />
          ))}
        </View>
      )}
      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel={t.diary.addToMeal[meal]}
        style={styles.add}
        testID={`meal-${meal}-add`}>
        <MaterialCommunityIcons name="plus-circle" size={22} color={colors.primary} />
        <Text style={[styles.addLabel, { color: colors.primary }]}>{t.diary.add}</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  subtotal: { fontSize: fontSize.body, fontWeight: '600' },
  empty: { fontSize: fontSize.small },
  list: { borderTopWidth: StyleSheet.hairlineWidth },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget,
    alignSelf: 'flex-start',
  },
  addLabel: { fontSize: fontSize.body, fontWeight: '600' },
});
