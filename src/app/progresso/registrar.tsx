import { router } from 'expo-router';

import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { addWeight } from '@/db/repositories/weights';
import { WeightForm } from '@/features/progress/weight-form';
import { t } from '@/i18n';
import { hapticSuccess } from '@/ui/haptics';
import { useOnce } from '@/ui/hooks/use-once';
import { useToday } from '@/ui/hooks/use-today';
import { useToast } from '@/ui/toast';

/** Registrar peso (§8.6). */
export default function RegisterWeightScreen() {
  const db = useDb();
  const today = useToday();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  return (
    <WeightForm
      initial={{ date: today, weight: '', waist: '', note: '' }}
      today={today}
      submitLabel={t.progress.save}
      onSubmit={once((value) => {
        mutate(db, (d) => addWeight(d, value));
        hapticSuccess();
        showToast(t.progress.saved);
        router.back();
      })}
    />
  );
}
