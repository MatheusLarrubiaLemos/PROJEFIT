import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { getFood } from '@/db/repositories/foods';
import type { FoodRow } from '@/db/schema';
import { draftFromFood, requiredFor, type ValidDraft } from '@/features/foods/food-draft';
import { FoodForm } from '@/features/foods/food-form';
import { isEditableFood, updateFood } from '@/features/foods/save-food';
import { t } from '@/i18n';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

/** "Corrigir dados" de um produto (Open Food Facts, rótulo ou criado à mão). */
export default function EditFoodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const food = useDbQuery((db) => getFood(db, id), id);
  if (!food || !isEditableFood(food)) return null;
  // Uma vez aberto, o formulário fica com o que a pessoa digita (gravar muda `food`).
  return <EditFood key={food.id} food={food} />;
}

function EditFood({ food }: { food: FoodRow }) {
  const db = useDb();
  const colors = useTheme();
  const once = useOnce();

  const save = once((draft: ValidDraft) => {
    mutate(db, (d) => updateFood(d, food, draft));
    router.back();
  });

  return (
    <FoodForm
      initial={draftFromFood(food)}
      required={requiredFor(food)}
      submitLabel={t.foodForm.save}
      onSubmit={save}
      header={
        <Text style={[styles.hint, { color: colors.textSecondary }]} testID="food-edit-hint">
          {t.foodForm.editHint}
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.small },
});
