import type { Sex } from '@/core/types';

/** Telas do onboarding na ordem (§8.2). */
export const ONBOARDING_SCREENS = [
  'welcome',
  'personal',
  'pregnancy',
  'activity',
  'goal',
  'summary',
  'consent',
] as const;

export type OnboardingScreen = (typeof ONBOARDING_SCREENS)[number];

/** Número da etapa e total: 7 etapas, ou 6 para homens, que pulam a de gestação. */
export function onboardingStep(
  screen: OnboardingScreen,
  sex: Sex | null,
): { step: number; total: number } {
  const screens = ONBOARDING_SCREENS.filter((s) => s !== 'pregnancy' || sex !== 'male');
  return { step: screens.indexOf(screen) + 1, total: screens.length };
}
