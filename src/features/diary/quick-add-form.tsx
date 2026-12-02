import { useState, type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { Meal } from '@/core/meals';
import type { NutrientMap } from '@/core/nutrients';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

import { MealPicker } from './meal-picker';
import { validateQuickAdd, type QuickAddField, type QuickAddValues } from './validation';

/** Formulário da adição rápida (§8.3): nome, kcal e macros opcionais, refeição. */
export function QuickAddForm({
  initial,
  initialMeal,
  snacksEnabled,
  submitLabel,
  onSubmit,
  extraFooter,
}: {
  initial: QuickAddValues;
  initialMeal: Meal;
  snacksEnabled: boolean;
  submitLabel: string;
  onSubmit: (name: string, nutrients: NutrientMap, meal: Meal) => void;
  extraFooter?: ReactNode;
}) {
  const colors = useTheme();
  const [values, setValues] = useState(initial);
  const [meal, setMeal] = useState(initialMeal);
  const [errors, setErrors] = useState<Partial<Record<QuickAddField, string>>>({});
  const set = (field: QuickAddField) => (text: string) =>
    setValues((v) => ({ ...v, [field]: text }));
  const submit = () => {
    const result = validateQuickAdd(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSubmit(result.name, result.nutrients, meal);
  };
  return (
    <Screen
      testID="quick-form"
      footer={
        <>
          <Button label={submitLabel} onPress={submit} testID="quick-save" />
          {extraFooter}
        </>
      }>
      <TextField
        label={t.diary.quickName}
        value={values.name}
        onChangeText={set('name')}
        placeholder={t.diary.quickNameDefault}
        testID="quick-name"
      />
      <TextField
        label={t.diary.quickKcal}
        value={values.kcal}
        onChangeText={set('kcal')}
        keyboardType="decimal-pad"
        suffix="kcal"
        error={errors.kcal}
        testID="quick-kcal"
      />
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{t.diary.quickMacrosHint}</Text>
      {(
        [
          ['protein', t.diary.quickProtein],
          ['carbs', t.diary.quickCarbs],
          ['fat', t.diary.quickFat],
        ] as const
      ).map(([field, label]) => (
        <TextField
          key={field}
          label={label}
          value={values[field]}
          onChangeText={set(field)}
          keyboardType="decimal-pad"
          suffix="g"
          error={errors[field]}
          testID={`quick-${field}`}
        />
      ))}
      <MealPicker value={meal} onChange={setMeal} snacksEnabled={snacksEnabled} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.small, lineHeight: 20 },
});
