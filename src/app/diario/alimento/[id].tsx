import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DailyTargets } from '@/core/daily-targets';
import { nutrientGoals } from '@/core/goals';
import { energyCheckFor } from '@/core/label';
import type { Meal, MealsConfig } from '@/core/meals';
import { scaleNutrients } from '@/core/portion';
import type { IsoDate } from '@/core/types';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { getFood, setFavorite } from '@/db/repositories/foods';
import type { FoodRow } from '@/db/schema';
import { logFood } from '@/features/diary/actions';
import { formatAmount } from '@/features/diary/format';
import { MealPicker } from '@/features/diary/meal-picker';
import { useDiaryTarget } from '@/features/diary/params';
import { portionRows } from '@/features/diary/portion-rows';
import { parseAmount } from '@/features/diary/validation';
import { RECIPE_FOOD_PREFIX } from '@/db/repositories/recipes';
import { isEditableFood } from '@/features/foods/save-food';
import { useProfileOverview } from '@/features/profile/use-profile';
import { FROM_SCANNER, isFromScanner } from '@/features/scanner/pick';
import { formatInputNumber, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { hapticSuccess } from '@/ui/haptics';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Chip } from '@/ui/components/chip';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';
import { useToast } from '@/ui/toast';

/**
 * Detalhe do alimento (§8.5): porção, tabela com % da meta, lupa/NOVA, favorito, adicionar. Produto
 * do Open Food Facts, de rótulo ou criado à mão: fonte, conferência de kcal e "Corrigir dados".
 */
export default function FoodDetailScreen() {
  const params = useLocalSearchParams<{ id: string; from?: string }>();
  const { id } = params;
  const fromScanner = isFromScanner(params);
  const food = useDbQuery((db) => getFood(db, id), id);
  const overview = useProfileOverview();
  const target = useDiaryTarget(overview?.profile.mealsConfig);
  if (!food || !overview) return null;
  return (
    <FoodDetail
      // Porções corrigidas ("Corrigir dados") recomeçam a escolha; favoritar não mexe nela.
      key={`${food.basis}|${food.servings.map((s) => `${s.label}:${s.amount}`).join('|')}`}
      food={food}
      targets={overview.targets}
      mealsConfig={overview.profile.mealsConfig}
      date={target.date}
      initialMeal={target.meal}
      fromScanner={fromScanner}
    />
  );
}

function FoodDetail({
  food,
  targets,
  mealsConfig,
  date,
  initialMeal,
  fromScanner,
}: {
  food: FoodRow;
  targets: DailyTargets | null;
  mealsConfig: MealsConfig;
  date: IsoDate;
  initialMeal: Meal;
  fromScanner: boolean;
}) {
  const db = useDb();
  const colors = useTheme();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const unit = food.basis === 'ml' ? 'mL' : 'g';
  const firstServing = food.servings[0];
  const [amountText, setAmountText] = useState(formatInputNumber(firstServing?.amount ?? 100));
  const [servingLabel, setServingLabel] = useState<string | null>(firstServing?.label ?? null);
  const [meal, setMeal] = useState(initialMeal);
  const amount = parseAmount(amountText);
  const rows =
    amount !== null
      ? portionRows(scaleNutrients(food.per100, amount), targets ? nutrientGoals(targets) : {})
      : [];
  const kcal100 = food.per100.energy_kcal;
  const portionText = amount !== null ? formatAmount(amount, food.basis) : '';
  const editable = isEditableFood(food);
  // Dados de terceiros ou digitados (§7.5): 4P + 4C + 9G ≈ kcal.
  const energyCheck = editable ? energyCheckFor(food.per100) : null;

  const edit = () =>
    router.push({
      pathname: '/diario/editar-alimento/[id]',
      params: { id: food.id, ...(fromScanner ? { from: FROM_SCANNER } : {}) },
    });

  const choose = (label: string | null, value: number) => {
    setServingLabel(label);
    setAmountText(formatInputNumber(value));
  };
  const add = () => {
    if (amount === null) return;
    addOnce(amount);
  };
  const addOnce = once((grams: number) => {
    mutate(db, (d) => logFood(d, { food, amount: grams, meal, date, servingLabel }));
    hapticSuccess();
    showToast(t.diary.added(t.diary.meals[meal]));
    router.dismissTo('/');
  });

  return (
    <Screen
      testID="food-detail"
      footer={
        <Button
          label={t.diary.addToMeal[meal]}
          onPress={add}
          disabled={amount === null}
          testID="food-add"
        />
      }>
      {food.imageUrl ? (
        <Image
          source={{ uri: food.imageUrl }}
          style={styles.image}
          contentFit="contain"
          accessible={false}
          testID="food-image"
        />
      ) : null}
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
            {food.name}
          </Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {[
              food.brand,
              t.diary.sources[food.source],
              kcal100 !== undefined
                ? t.diary.per100(formatNumber(kcal100, 0), unit)
                : t.diary.unknownKcal,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Pressable
          onPress={() => mutate(db, (d) => setFavorite(d, food.id, !food.isFavorite))}
          accessibilityRole="button"
          accessibilityLabel={food.isFavorite ? t.diary.unfavorite : t.diary.favorite}
          accessibilityState={{ selected: food.isFavorite }}
          style={styles.star}
          testID="food-favorite">
          <MaterialCommunityIcons
            name={food.isFavorite ? 'star' : 'star-outline'}
            size={28}
            color={colors.primary}
          />
        </Pressable>
      </View>
      {(food.anvisaFlags ?? []).length > 0 || food.novaGroup === 4 ? (
        <View style={styles.badges}>
          {(food.anvisaFlags ?? []).map((flag) => (
            <Text
              key={flag}
              style={[styles.lupa, { color: colors.text, borderColor: colors.text }]}>
              {`🔍 ${t.anvisa[flag]}`}
            </Text>
          ))}
          {food.novaGroup === 4 ? (
            <Text style={[styles.lupa, { color: colors.text, borderColor: colors.text }]}>
              {t.diary.novaUltra}
            </Text>
          ) : null}
        </View>
      ) : null}
      {food.novaGroup === 4 ? (
        <Text style={[styles.note, { color: colors.textSecondary }]} testID="food-nova-note">
          {t.barcode.novaNote}
        </Text>
      ) : null}
      {energyCheck && !energyCheck.ok ? (
        <Banner
          message={t.barcode.energyMismatch(
            formatNumber(energyCheck.declaredKcal, 0),
            formatNumber(energyCheck.computedKcal, 0),
          )}
          tone="warning"
          testID="food-energy-warning"
        />
      ) : null}

      <Card title={t.diary.portionTitle}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {food.servings.map((s) => (
            <Chip
              key={s.label}
              label={`${s.label} (${formatAmount(s.amount, food.basis)})`}
              selected={servingLabel === s.label && amount === s.amount}
              onPress={() => choose(s.label, s.amount)}
            />
          ))}
          <Chip
            label={t.diary.gramsChip('100', unit)}
            selected={servingLabel === null && amount === 100}
            onPress={() => choose(null, 100)}
            testID="portion-100"
          />
        </View>
        <TextField
          label={t.diary.amountLabel(unit)}
          value={amountText}
          onChangeText={(text) => {
            setAmountText(text);
            setServingLabel(null);
          }}
          keyboardType="decimal-pad"
          suffix={unit}
          error={amount !== null || amountText.trim() === '' ? undefined : t.diary.errors.amount}
          testID="food-amount"
        />
        <MealPicker value={meal} onChange={setMeal} snacksEnabled={mealsConfig.snacksEnabled} />
      </Card>

      {amount !== null ? (
        <Card title={t.diary.nutritionTitle(portionText)} testID="food-nutrition">
          {rows.map((row) => (
            <View
              key={row.code}
              style={[styles.row, { borderBottomColor: colors.border }]}
              accessible
              accessibilityLabel={`${row.label}: ${row.value}${row.pct ? `, ${row.pct}` : ''}`}
              testID={`nutrient-${row.code}`}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>{row.label}</Text>
              <View style={styles.rowValues}>
                <Text style={[styles.rowValue, { color: colors.text }]}>{row.value}</Text>
                {row.pct ? (
                  <Text style={[styles.rowPct, { color: colors.textSecondary }]}>{row.pct}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {food.source === 'recipe' ? (
        <Button
          label={t.diary.recipe.edit}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/diario/receita',
              params: { id: food.id.slice(RECIPE_FOOD_PREFIX.length) },
            })
          }
          testID="food-edit-recipe"
        />
      ) : null}
      {editable ? (
        <Button label={t.barcode.edit} variant="secondary" onPress={edit} testID="food-edit" />
      ) : null}
      {food.source === 'off' ? (
        <Text style={[styles.note, { color: colors.textSecondary }]} testID="food-attribution">
          {t.barcode.attribution}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  image: { width: '100%', height: 140, borderRadius: radius.card },
  note: { fontSize: fontSize.small },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.one },
  name: { fontSize: fontSize.headline, fontWeight: '700' },
  meta: { fontSize: fontSize.small, marginTop: spacing.half },
  star: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  lupa: {
    fontSize: fontSize.caption,
    fontWeight: '700',
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.two,
    paddingVertical: spacing.half,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { flex: 1, fontSize: fontSize.body },
  rowValues: { alignItems: 'flex-end' },
  rowValue: { fontSize: fontSize.body, fontWeight: '600' },
  rowPct: { fontSize: fontSize.caption },
});
