import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IsoDate } from '@/core/types';
import { formatDayLabel, formatLongDate } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { CalendarModal } from '@/ui/components/calendar-modal';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

import {
  validateWeightForm,
  type WeightFormField,
  type WeightFormResult,
  type WeightFormValues,
} from './validation';

type SavedWeight = Extract<WeightFormResult, { ok: true }>['value'];

/** Pesagem (§8.6): data, peso, cintura e observação (opcionais). */
export function WeightForm({
  initial,
  today,
  submitLabel,
  onSubmit,
  extraFooter,
}: {
  initial: WeightFormValues;
  today: IsoDate;
  submitLabel: string;
  onSubmit: (value: SavedWeight) => void;
  extraFooter?: ReactNode;
}) {
  const colors = useTheme();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<WeightFormField, string>>>({});
  const [calendarOpen, setCalendarOpen] = useState(false);
  const set = (field: Exclude<WeightFormField, 'date'>) => (text: string) =>
    setValues((v) => ({ ...v, [field]: text }));
  const submit = () => {
    const result = validateWeightForm(values, today);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSubmit(result.value);
  };
  return (
    <Screen
      testID="weight-form"
      footer={
        <>
          <Button label={submitLabel} onPress={submit} testID="weight-save" />
          {extraFooter}
        </>
      }>
      <View style={styles.group}>
        <Text style={[styles.label, { color: colors.text }]}>{t.progress.dateLabel}</Text>
        <Pressable
          onPress={() => setCalendarOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${t.progress.dateLabel}: ${formatLongDate(values.date)}. ${t.progress.changeDate}`}
          style={[styles.date, { borderColor: colors.border, backgroundColor: colors.surface }]}
          testID="weight-date">
          <MaterialCommunityIcons name="calendar-month-outline" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>
            {formatDayLabel(values.date, today)}
          </Text>
        </Pressable>
        {errors.date ? (
          <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
            {errors.date}
          </Text>
        ) : null}
      </View>
      <TextField
        label={t.progress.weightLabel}
        value={values.weight}
        onChangeText={set('weight')}
        keyboardType="decimal-pad"
        suffix="kg"
        error={errors.weight}
        testID="weight-value"
      />
      <TextField
        label={t.progress.waistLabel}
        value={values.waist}
        onChangeText={set('waist')}
        keyboardType="decimal-pad"
        suffix="cm"
        hint={t.progress.waistHint}
        error={errors.waist}
        testID="weight-waist"
      />
      <TextField
        label={t.progress.noteLabel}
        value={values.note}
        onChangeText={set('note')}
        maxLength={200}
        error={errors.note}
        testID="weight-note"
      />
      <CalendarModal
        visible={calendarOpen}
        selected={values.date}
        today={today}
        onSelect={(date) => setValues((v) => ({ ...v, date }))}
        onClose={() => setCalendarOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.half },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget + 4,
    paddingHorizontal: spacing.two,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  dateText: { fontSize: fontSize.body },
  error: { fontSize: fontSize.small },
});
