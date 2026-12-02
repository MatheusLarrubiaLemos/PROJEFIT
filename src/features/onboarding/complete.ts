import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import type { ActivityLevel, IsoDate } from '@/core/types';
import { notifyDbChanged } from '@/db/live';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
import type { ProfileRow } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { GoalData, PersonalData } from './schemas';

export interface CompletedOnboarding {
  personal: PersonalData;
  pregnantOrLactating: boolean;
  activityLevel: ActivityLevel;
  goal: GoalData;
  consentAt: string;
}

/** Grava o perfil e a primeira pesagem numa única transação e avisa as telas. */
export function completeOnboarding(
  db: AppDb,
  data: CompletedOnboarding,
  today: IsoDate,
): ProfileRow {
  const profile = db.transaction((tx) => {
    const saved = saveProfile(tx, {
      sex: data.personal.sex,
      birthDate: data.personal.birthDate,
      heightCm: data.personal.heightCm,
      activityLevel: data.activityLevel,
      goal: data.goal.goal,
      targetWeightKg: data.goal.targetWeightKg,
      weeklyRateKg: data.goal.weeklyRateKg,
      pregnantOrLactating: data.pregnantOrLactating,
      mealsConfig: DEFAULT_MEALS_CONFIG,
      consentAt: data.consentAt,
    });
    addWeight(tx, { date: today, weightKg: data.personal.weightKg });
    return saved;
  });
  notifyDbChanged();
  return profile;
}
