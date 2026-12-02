import { router, useLocalSearchParams } from 'expo-router';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { deleteWeight, getWeight, restoreWeight, updateWeight } from '@/db/repositories/weights';
import type { WeightEntry } from '@/db/schema';
import { WeightForm } from '@/features/progress/weight-form';
import { formatDayLabel, formatInputNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { useOnce } from '@/ui/hooks/use-once';
import { useToday } from '@/ui/hooks/use-today';
import { useToast } from '@/ui/toast';

/** Editar ou excluir uma pesagem (histórico editável, §8.6). */
export default function EditWeightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useDbQuery((db) => getWeight(db, id), id);
  if (!entry) return null;
  return <EditWeight entry={entry} />;
}

function EditWeight({ entry }: { entry: WeightEntry }) {
  const db = useDb();
  const today = useToday();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const remove = once(() => {
    mutate(db, (d) => deleteWeight(d, entry.id));
    showToast(t.progress.deleted(formatDayLabel(entry.date, today)), {
      label: t.diary.undo,
      onPress: () => mutate(db, (d) => restoreWeight(d, entry)),
    });
    router.back();
  });
  return (
    <WeightForm
      initial={{
        date: entry.date,
        weight: formatInputNumber(entry.weightKg),
        waist: entry.waistCm !== null ? formatInputNumber(entry.waistCm) : '',
        note: entry.note ?? '',
      }}
      today={today}
      submitLabel={t.progress.save}
      onSubmit={once((value) => {
        mutate(db, (d) => updateWeight(d, entry.id, value));
        router.back();
      })}
      extraFooter={
        <Button
          label={t.progress.delete}
          onPress={remove}
          variant="secondary"
          testID="weight-delete"
        />
      }
    />
  );
}
