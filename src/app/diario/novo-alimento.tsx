import { router, useLocalSearchParams } from 'expo-router';

import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { useDiaryTarget } from '@/features/diary/params';
import { emptyDraft, type ValidDraft } from '@/features/foods/food-draft';
import { FoodForm } from '@/features/foods/food-form';
import { createFood } from '@/features/foods/save-food';
import { useProfile } from '@/features/profile/use-profile';
import { FROM_SCANNER, isFromScanner } from '@/features/scanner/pick';
import { t } from '@/i18n';
import { useOnce } from '@/ui/hooks/use-once';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Cadastro à mão (produto sem dados no Open Food Facts, ou criado pela pessoa): vira um alimento
 * `custom:<uuid>`, com o código de barras quando veio do scanner (a próxima leitura já o encontra).
 */
export default function NewFoodScreen() {
  const db = useDb();
  const params = useLocalSearchParams<{
    barcode?: string;
    name?: string;
    brand?: string;
    from?: string;
  }>();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  const once = useOnce();
  const fromScanner = isFromScanner(params);

  const save = once((draft: ValidDraft) => {
    const food = mutate(db, (d) => createFood(d, draft, 'custom'));
    router.replace({
      pathname: '/diario/alimento/[id]',
      params: {
        id: food.id,
        date: target.date,
        meal: target.meal,
        ...(fromScanner ? { from: FROM_SCANNER } : {}),
      },
    });
  });

  return (
    <FoodForm
      initial={emptyDraft({
        barcode: first(params.barcode) ?? null,
        name: first(params.name) ?? null,
        brand: first(params.brand) ?? null,
      })}
      submitLabel={t.foodForm.save}
      onSubmit={save}
    />
  );
}
