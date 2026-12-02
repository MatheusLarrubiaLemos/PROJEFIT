import { t } from '@/i18n';
import { ProgressSteps } from '@/ui/components/progress-steps';

import { onboardingStep, type OnboardingScreen } from './steps';
import { useOnboarding } from './store';

/** "Etapa N de 7" (ou "de 6" para homens, que pulam a etapa de gestação). */
export function OnboardingProgress({ screen }: { screen: OnboardingScreen }) {
  const sex = useOnboarding((s) => s.draft.sex);
  const { step, total } = onboardingStep(screen, sex);
  return <ProgressSteps step={step} total={total} label={t.onboarding.step(step, total)} />;
}
