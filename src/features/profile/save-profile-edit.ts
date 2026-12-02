import type { IsoDate } from '@/core/types';
import { notifyDbChanged } from '@/db/live';
import { updateProfile } from '@/db/repositories/profile';
import { addWeight, latestWeight, updateWeight } from '@/db/repositories/weights';
import type { AppDb } from '@/db/types';

import type { ProfileEditResult } from './edit-schema';

/**
 * Salva a edição do perfil. Se o peso mudou, registra a pesagem de hoje (atualiza a de hoje, se
 * já existir) — as metas são recalculadas na hora (§5.0).
 */
export function saveProfileEdit(db: AppDb, data: ProfileEditResult, today: IsoDate): void {
  db.transaction((tx) => {
    updateProfile(tx, {
      sex: data.personal.sex,
      birthDate: data.personal.birthDate,
      heightCm: data.personal.heightCm,
      activityLevel: data.activityLevel,
      pregnantOrLactating: data.pregnantOrLactating,
      goal: data.goal.goal,
      targetWeightKg: data.goal.targetWeightKg,
      weeklyRateKg: data.goal.weeklyRateKg,
    });
    const last = latestWeight(tx);
    if (!last || Math.abs(last.weightKg - data.personal.weightKg) > 1e-9) {
      if (last && last.date === today)
        updateWeight(tx, last.id, { weightKg: data.personal.weightKg });
      else addWeight(tx, { date: today, weightKg: data.personal.weightKg });
    }
  });
  notifyDbChanged();
}
