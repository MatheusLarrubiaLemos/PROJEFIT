import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { NutrientMap } from '@/core/nutrients';
import { sumNutrients } from '@/core/portion';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { listLogByDate } from '@/db/repositories/log';
import {
  deleteRecipe,
  listRecipes,
  saveRecipe,
  type RecipeWithItems,
} from '@/db/repositories/recipes';
import { addItemsToMeal, toRecipeItems } from '@/features/diary/actions';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { formatDayLabel, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { hapticSuccess } from '@/ui/haptics';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';
import { ToastHost, useToast } from '@/ui/toast';

const summaryOf = (items: readonly { nutrients: NutrientMap }[]) =>
  t.diary.savedMeals.summary(
    items.length,
    formatNumber(sumNutrients(items.map((i) => i.nutrients)).energy_kcal ?? 0, 0),
  );

/**
 * Refeições salvas (Fase 9): tocar numa refeição salva adiciona os itens à refeição escolhida;
 * a refeição atual (com itens) pode ser salva com um nome.
 */
export default function SavedMealsScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const profile = useProfile();
  const { date, meal } = useDiaryTarget(profile?.mealsConfig);
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const s = t.diary.savedMeals;
  const saved = useDbQuery((d) => listRecipes(d, 'meal'));
  const current = useDbQuery(
    (d) => listLogByDate(d, date).filter((e) => e.meal === meal),
    `${date}:${meal}`,
  );
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const add = once((recipe: RecipeWithItems) => {
    const n = mutate(db, (d) => addItemsToMeal(d, recipe.items, date, meal));
    hapticSuccess();
    showToast(s.added(n));
    router.back();
  });

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(s.nameRequired);
      return;
    }
    mutate(db, (d) =>
      saveRecipe(d, { kind: 'meal', name: trimmed, items: toRecipeItems(current) }),
    );
    hapticSuccess();
    showToast(s.saved(trimmed));
    setName('');
    setError(undefined);
  };

  const remove = (recipe: RecipeWithItems) => {
    mutate(db, (d) => deleteRecipe(d, recipe.id));
    showToast(s.deleted(recipe.name));
  };

  return (
    <View style={styles.flex}>
      <Screen testID="saved-meals-screen">
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {`${t.diary.meals[meal]} · ${formatDayLabel(date, today)}`}
        </Text>
        {saved.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]} testID="saved-meals-empty">
            {s.empty}
          </Text>
        ) : (
          <View style={styles.list}>
            {saved.map((recipe) => (
              <View
                key={recipe.id}
                style={[
                  styles.row,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Pressable
                  onPress={() => add(recipe)}
                  accessibilityRole="button"
                  accessibilityLabel={`${recipe.name}. ${summaryOf(recipe.items)}`}
                  style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.85 : 1 }]}
                  testID={`saved-meal-${recipe.id}`}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                    {recipe.name}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {summaryOf(recipe.items)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => remove(recipe)}
                  accessibilityRole="button"
                  accessibilityLabel={s.delete(recipe.name)}
                  hitSlop={8}
                  style={styles.icon}
                  testID={`saved-meal-delete-${recipe.id}`}>
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={22}
                    color={colors.textSecondary}
                  />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {current.length > 0 ? (
          <Card
            title={s.saveTitle(t.diary.meals[meal].toLowerCase())}
            testID="saved-meals-save-card">
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              {`${s.saveHint} ${summaryOf(current)}`}
            </Text>
            <TextField
              label={s.nameLabel}
              value={name}
              onChangeText={(v) => {
                setName(v);
                setError(undefined);
              }}
              error={error}
              maxLength={60}
              testID="saved-meal-name"
            />
            <Button label={s.save} onPress={save} testID="saved-meal-save" />
          </Card>
        ) : null}
      </Screen>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  subtitle: { fontSize: fontSize.body },
  empty: { fontSize: fontSize.body, textAlign: 'center', paddingVertical: spacing.three },
  list: { gap: spacing.one },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingRight: spacing.one,
  },
  rowMain: { flex: 1, minHeight: minTouchTarget + 12, padding: spacing.two, gap: spacing.half },
  icon: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: fontSize.body },
  meta: { fontSize: fontSize.small },
});
