import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { scaleNutrients } from '@/core/portion';
import { AMOUNT_RANGE, RECIPE_YIELD_RANGE } from '@/core/ranges';
import { recipePer100 } from '@/core/recipe';
import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import {
  deleteRecipe,
  getRecipe,
  saveRecipe,
  type SaveRecipeInput,
} from '@/db/repositories/recipes';
import { formatAmount } from '@/features/diary/format';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { draftFromRecipe, useRecipeDraft, validateRecipeDraft } from '@/features/recipes/draft';
import { RECIPE_PICK } from '@/features/scanner/pick';
import { formatNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { hapticSuccess } from '@/ui/haptics';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';
import { useToast } from '@/ui/toast';

const inRange = (v: number | null, r: { min: number; max: number }): v is number =>
  v !== null && v >= r.min && v <= r.max;

/**
 * Receita (Fase 9): ingredientes com as quantidades usadas, peso pronto e porções opcionais.
 * Salva vira um alimento ("Receita") com os valores por 100 g do prato pronto, na busca.
 */
export default function RecipeScreen() {
  const db = useDb();
  const colors = useTheme();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const draft = useRecipeDraft();
  const [error, setError] = useState<string>();
  const r = t.diary.recipe;

  // Abre vazio, ou com a receita gravada. Voltar da busca (ingrediente novo) não reabre.
  useEffect(() => {
    const recipe = id ? getRecipe(db, id) : undefined;
    useRecipeDraft.getState().reset(recipe ? draftFromRecipe(recipe) : undefined);
  }, [db, id]);

  // Prévia: só com as quantidades válidas.
  const valid = draft.items.flatMap((i) => {
    const amount = parseDecimal(i.amountText);
    return inRange(amount, AMOUNT_RANGE)
      ? [{ amount, nutrients: scaleNutrients(i.per100, amount) }]
      : [];
  });
  const yieldParsed = parseDecimal(draft.yieldText);
  const yieldG = inRange(yieldParsed, RECIPE_YIELD_RANGE) ? yieldParsed : null;
  const sum = valid.reduce((acc, i) => acc + i.amount, 0);
  const per100 = valid.length > 0 ? recipePer100(valid, yieldG) : null;
  const knownEverywhere = per100 ? Object.keys(per100).length : 0;
  const knownSomewhere = new Set(valid.flatMap((i) => Object.keys(i.nutrients))).size;

  const save = () => {
    const check = validateRecipeDraft(useRecipeDraft.getState());
    if (!check.ok) {
      setError(check.error);
      return;
    }
    persist(check.input);
  };
  const persist = once((input: SaveRecipeInput) => {
    mutate(db, (d) => saveRecipe(d, input));
    hapticSuccess();
    showToast(r.saved(input.name));
    router.back();
  });

  const remove = once(() => {
    if (!draft.id) return;
    mutate(db, (d) => deleteRecipe(d, draft.id as string));
    showToast(r.deleted(draft.name));
    router.dismissTo('/');
  });

  return (
    <Screen
      testID="recipe-screen"
      footer={<Button label={r.save} onPress={save} testID="recipe-save" />}>
      <TextField
        label={r.nameLabel}
        value={draft.name}
        onChangeText={(name) => {
          draft.set({ name });
          setError(undefined);
        }}
        maxLength={80}
        testID="recipe-name"
      />
      <Card title={r.ingredients} testID="recipe-ingredients">
        {draft.items.length === 0 ? (
          <Text style={[styles.meta, { color: colors.textSecondary }]} testID="recipe-no-items">
            {r.noIngredients}
          </Text>
        ) : (
          draft.items.map((item) => (
            <View key={item.key} style={styles.item} testID={`recipe-item-${item.key}`}>
              <View style={styles.itemTexts}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {t.diary.sources[item.source as keyof typeof t.diary.sources] ?? item.source}
                </Text>
              </View>
              <View style={[styles.amountBox, { borderColor: colors.border }]}>
                <TextInput
                  value={item.amountText}
                  onChangeText={(text) => {
                    draft.setAmount(item.key, text);
                    setError(undefined);
                  }}
                  keyboardType="decimal-pad"
                  accessibilityLabel={r.amountLabel(item.name)}
                  style={[styles.amountInput, { color: colors.text }]}
                  maxLength={7}
                  testID={`recipe-amount-${item.key}`}
                />
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {item.unit === 'ml' ? 'mL' : 'g'}
                </Text>
              </View>
              <Pressable
                onPress={() => draft.remove(item.key)}
                accessibilityRole="button"
                accessibilityLabel={r.remove(item.name)}
                hitSlop={8}
                style={styles.icon}
                testID={`recipe-remove-${item.key}`}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
          ))
        )}
        <Button
          label={r.addIngredient}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/diario/buscar',
              params: { pick: RECIPE_PICK, date: target.date, meal: target.meal },
            })
          }
          testID="recipe-add-ingredient"
        />
      </Card>
      <TextField
        label={r.yieldLabel}
        value={draft.yieldText}
        onChangeText={(yieldText) => {
          draft.set({ yieldText });
          setError(undefined);
        }}
        hint={r.yieldHint(formatAmount(sum, 'g'))}
        keyboardType="decimal-pad"
        suffix="g"
        maxLength={7}
        testID="recipe-yield"
      />
      <TextField
        label={r.portionsLabel}
        value={draft.portionsText}
        onChangeText={(portionsText) => {
          draft.set({ portionsText });
          setError(undefined);
        }}
        keyboardType="number-pad"
        maxLength={3}
        testID="recipe-portions"
      />
      {per100 ? (
        <Text style={[styles.preview, { color: colors.text }]} testID="recipe-per100">
          {r.per100(per100.energy_kcal === undefined ? '?' : formatNumber(per100.energy_kcal, 0))}
        </Text>
      ) : null}
      {knownSomewhere > knownEverywhere ? (
        <Text style={[styles.meta, { color: colors.textSecondary }]} testID="recipe-missing">
          {r.missingNote}
        </Text>
      ) : null}
      {error ? <Banner message={error} tone="danger" testID="recipe-error" /> : null}
      {draft.id ? (
        <Button label={r.delete} variant="ghost" onPress={remove} testID="recipe-delete" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  itemTexts: { flex: 1, minWidth: 0, gap: spacing.half },
  name: { fontSize: fontSize.body },
  meta: { fontSize: fontSize.small },
  preview: { fontSize: fontSize.body, fontWeight: '600' },
  amountBox: {
    width: 104,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.half,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.one,
    minHeight: minTouchTarget,
  },
  // Largura fixa: na web o campo de texto ocuparia a linha toda e espremeria o nome.
  amountInput: { flex: 1, minWidth: 0, fontSize: fontSize.body, textAlign: 'right' },
  icon: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
