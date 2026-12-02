import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { rescaleNutrients } from '@/core/diary';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { getLogEntry } from '@/db/repositories/log';
import type { LogEntry } from '@/db/schema';
import {
  changeFoodEntry,
  changeQuickEntry,
  isQuickAdd,
  removeEntry,
  restoreEntry,
} from '@/features/diary/actions';
import { formatGramsShort, formatKcalValue } from '@/features/diary/format';
import { MealPicker } from '@/features/diary/meal-picker';
import { QuickAddForm } from '@/features/diary/quick-add-form';
import { parseAmount } from '@/features/diary/validation';
import { useProfile } from '@/features/profile/use-profile';
import { formatInputNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';
import { useToast } from '@/ui/toast';

/** Editar um item do diário: quantidade e refeição (ou kcal/macros na adição rápida); excluir. */
export default function EditEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useDbQuery((db) => getLogEntry(db, id), id);
  const profile = useProfile();
  if (!entry || !profile) return null;
  const snacksEnabled = profile.mealsConfig.snacksEnabled;
  return isQuickAdd(entry) ? (
    <EditQuickEntry entry={entry} snacksEnabled={snacksEnabled} />
  ) : (
    <EditFoodEntry entry={entry} snacksEnabled={snacksEnabled} />
  );
}

function useDelete(entry: LogEntry) {
  const db = useDb();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  return once(() => {
    mutate(db, (d) => removeEntry(d, entry.id));
    showToast(t.diary.deleted(entry.name), {
      label: t.diary.undo,
      onPress: () => mutate(db, (d) => restoreEntry(d, entry)),
    });
    router.back();
  });
}

function EditFoodEntry({ entry, snacksEnabled }: { entry: LogEntry; snacksEnabled: boolean }) {
  const db = useDb();
  const colors = useTheme();
  const remove = useDelete(entry);
  const once = useOnce();
  const unit = entry.unit === 'ml' ? 'mL' : 'g';
  const [amountText, setAmountText] = useState(formatInputNumber(entry.amount));
  const [meal, setMeal] = useState(entry.meal);
  const amount = parseAmount(amountText);
  const preview = amount !== null ? rescaleNutrients(entry.nutrients, entry.amount, amount) : null;
  const save = () => {
    if (amount !== null) saveOnce(amount);
  };
  const saveOnce = once((grams: number) => {
    mutate(db, (d) => changeFoodEntry(d, entry, { amount: grams, meal }));
    router.back();
  });
  return (
    <Screen
      testID="edit-entry"
      footer={
        <>
          <Button
            label={t.diary.save}
            onPress={save}
            disabled={amount === null}
            testID="entry-save"
          />
          <Button
            label={t.diary.deleteItem}
            onPress={remove}
            variant="secondary"
            testID="entry-delete"
          />
        </>
      }>
      <Text accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
        {entry.name}
      </Text>
      <TextField
        label={t.diary.amountLabel(unit)}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        suffix={unit}
        error={amount !== null || amountText.trim() === '' ? undefined : t.diary.errors.amount}
        testID="entry-amount"
      />
      {preview ? (
        <Text style={[styles.preview, { color: colors.textSecondary }]} testID="entry-preview">
          {`${formatKcalValue(preview.energy_kcal)} · ${t.diary.macrosMini(
            formatGramsShort(preview.protein_g),
            formatGramsShort(preview.carbs_g),
            formatGramsShort(preview.fat_g),
          )}`}
        </Text>
      ) : null}
      <MealPicker value={meal} onChange={setMeal} snacksEnabled={snacksEnabled} />
    </Screen>
  );
}

function EditQuickEntry({ entry, snacksEnabled }: { entry: LogEntry; snacksEnabled: boolean }) {
  const db = useDb();
  const remove = useDelete(entry);
  const once = useOnce();
  const n = entry.nutrients;
  const text = (v: number | undefined) => (v === undefined ? '' : formatInputNumber(v));
  return (
    <QuickAddForm
      initial={{
        name: entry.name,
        kcal: text(n.energy_kcal),
        protein: text(n.protein_g),
        carbs: text(n.carbs_g),
        fat: text(n.fat_g),
      }}
      initialMeal={entry.meal}
      snacksEnabled={snacksEnabled}
      submitLabel={t.diary.save}
      onSubmit={once((name, nutrients, meal) => {
        mutate(db, (d) => changeQuickEntry(d, entry, { name, nutrients, meal }));
        router.back();
      })}
      extraFooter={
        <Button
          label={t.diary.deleteItem}
          onPress={remove}
          variant="secondary"
          testID="entry-delete"
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  name: { fontSize: fontSize.headline, fontWeight: '700' },
  preview: { fontSize: fontSize.body },
});
