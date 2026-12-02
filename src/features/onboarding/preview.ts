import { computeDailyTargets, type DailyTargets, type ProfileInput } from '@/core/daily-targets';
import type { ActivityLevel, IsoDate } from '@/core/types';

import {
  validateActivity,
  validateGoal,
  validatePersonal,
  type GoalData,
  type PersonalData,
} from './schemas';
import type { OnboardingDraft } from './store';

export interface DraftPreview {
  personal: PersonalData;
  pregnantOrLactating: boolean;
  activityLevel: ActivityLevel;
  goal: GoalData;
  profileInput: ProfileInput;
  targets: DailyTargets;
}

/** Monta o perfil e as metas a partir do rascunho completo (ou `null` se faltar algo). */
export function previewDraft(draft: OnboardingDraft, today: IsoDate): DraftPreview | null {
  const personal = validatePersonal(draft, today);
  if (!personal.ok) return null;
  const pregnantOrLactating = personal.value.sex === 'female' && draft.pregnantOrLactating === true;
  const activity = validateActivity(draft.activityLevel);
  if (!activity.ok) return null;
  const goal = validateGoal(draft, personal.value, pregnantOrLactating);
  if (!goal.ok) return null;
  const profileInput: ProfileInput = {
    sex: personal.value.sex,
    birthDate: personal.value.birthDate,
    heightCm: personal.value.heightCm,
    activityLevel: activity.value,
    goal: goal.value.goal,
    targetWeightKg: goal.value.targetWeightKg,
    weeklyRateKg: goal.value.weeklyRateKg,
    energyMethod: 'eer2023',
    macroPreset: 'balanced',
    customMacros: null,
    pregnantOrLactating,
    maintenanceOverrideKcal: null,
    waterGoalMl: null,
  };
  return {
    personal: personal.value,
    pregnantOrLactating,
    activityLevel: activity.value,
    goal: goal.value,
    profileInput,
    targets: computeDailyTargets(profileInput, personal.value.weightKg, today),
  };
}
