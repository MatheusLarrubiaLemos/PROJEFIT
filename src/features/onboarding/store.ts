import { create } from 'zustand';

import { RECOMMENDED_WEEKLY_RATE } from '@/core/targets';
import type { ActivityLevel, Goal, Sex, WeeklyRateKg } from '@/core/types';

/** Rascunho do onboarding (§8.2). Campos de texto guardam o que foi digitado. */
export interface OnboardingDraft {
  sex: Sex | null;
  /** 'DD/MM/AAAA' como digitado. */
  birthDate: string;
  heightCm: string;
  weightKg: string;
  pregnantOrLactating: boolean | null;
  activityLevel: ActivityLevel | null;
  goal: Goal | null;
  targetWeightKg: string;
  weeklyRateKg: WeeklyRateKg;
}

export const EMPTY_DRAFT: OnboardingDraft = {
  sex: null,
  birthDate: '',
  heightCm: '',
  weightKg: '',
  pregnantOrLactating: null,
  activityLevel: null,
  goal: null,
  targetWeightKg: '',
  weeklyRateKg: RECOMMENDED_WEEKLY_RATE,
};

interface OnboardingState {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
}

export const useOnboarding = create<OnboardingState>((set) => ({
  draft: EMPTY_DRAFT,
  update: (patch) =>
    set((state) => {
      const draft = { ...state.draft, ...patch };
      // Mudou o sexo: a resposta anterior sobre gestação/lactação não vale mais; a pergunta (§5)
      // volta em branco (escolher "Homem" grava "não", e voltar para "Mulher" não pode herdar).
      const sexChanged = patch.sex !== undefined && patch.sex !== state.draft.sex;
      if (sexChanged && patch.pregnantOrLactating === undefined) draft.pregnantOrLactating = null;
      return { draft };
    }),
  reset: () => set({ draft: EMPTY_DRAFT }),
}));
