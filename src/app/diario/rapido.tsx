import { router } from 'expo-router';

import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { logQuickAdd } from '@/features/diary/actions';
import { useDiaryTarget } from '@/features/diary/params';
import { QuickAddForm } from '@/features/diary/quick-add-form';
import { useProfile } from '@/features/profile/use-profile';
import { t } from '@/i18n';
import { hapticSuccess } from '@/ui/haptics';
import { useOnce } from '@/ui/hooks/use-once';
import { useToast } from '@/ui/toast';

/** Adição rápida (§8.3): só kcal (e macros, se souber). */
export default function QuickAddScreen() {
  const db = useDb();
  const profile = useProfile();
  const { date, meal } = useDiaryTarget(profile?.mealsConfig);
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  if (!profile) return null;
  return (
    <QuickAddForm
      initial={{ name: '', kcal: '', protein: '', carbs: '', fat: '' }}
      initialMeal={meal}
      snacksEnabled={profile.mealsConfig.snacksEnabled}
      submitLabel={t.diary.add}
      onSubmit={once((name, nutrients, chosenMeal) => {
        mutate(db, (d) => logQuickAdd(d, { name, nutrients, meal: chosenMeal, date }));
        hapticSuccess();
        showToast(t.diary.added(t.diary.meals[chosenMeal]));
        router.back();
      })}
    />
  );
}
