import { StyleSheet, Text, View } from 'react-native';

import { MEALS, type Meal } from '@/core/meals';
import { t } from '@/i18n';
import { Chip } from '@/ui/components/chip';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

/** Escolha da refeição; "Lanches" só aparece se estiver ligado (ou já escolhido). */
export function MealPicker({
  value,
  onChange,
  snacksEnabled,
}: {
  value: Meal;
  onChange: (meal: Meal) => void;
  snacksEnabled: boolean;
}) {
  const colors = useTheme();
  const meals = MEALS.filter((m) => m !== 'snack' || snacksEnabled || value === 'snack');
  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.text }]}>{t.diary.mealLabel}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {meals.map((meal) => (
          <Chip
            key={meal}
            label={t.diary.meals[meal]}
            selected={value === meal}
            onPress={() => onChange(meal)}
            testID={`meal-chip-${meal}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.one },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
});
