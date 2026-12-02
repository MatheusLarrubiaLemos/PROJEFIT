import { Redirect, router } from 'expo-router';

import { todayIso } from '@/core/dates';
import { previewDraft } from '@/features/onboarding/preview';
import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { BmiCard } from '@/features/profile/bmi-card';
import { TargetsSummary } from '@/features/profile/targets-summary';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Screen } from '@/ui/components/screen';

/** Resumo (§8.2): IMC com a escala da OMS, faixa saudável, meta de kcal, macros, micros e método. */
export default function SummaryStep() {
  const draft = useOnboarding((s) => s.draft);
  const preview = previewDraft(draft, todayIso());
  if (!preview) return <Redirect href="/boas-vindas" />;
  return (
    <Screen
      testID="summary-screen"
      footer={
        <Button
          label={t.onboarding.continue}
          onPress={() => router.push('/consentimento')}
          testID="summary-continue"
        />
      }>
      <OnboardingProgress screen="summary" />
      <BmiCard targets={preview.targets} />
      <TargetsSummary
        targets={preview.targets}
        profile={{
          sex: preview.personal.sex,
          heightCm: preview.personal.heightCm,
          activityLevel: preview.activityLevel,
          goal: preview.goal.goal,
        }}
        weightKg={preview.personal.weightKg}
      />
      <Banner message={t.disclaimer} />
    </Screen>
  );
}
