import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { bmi as computeBmi, healthyWeightRange } from '@/core/bmi';
import { todayIso } from '@/core/dates';
import { checkTargetWeight, goalAvailability } from '@/core/safety';
import { allowedWeeklyRates, clampWeeklyRate, RECOMMENDED_WEEKLY_RATE } from '@/core/targets';
import {
  validateGoal,
  validatePersonal,
  WEIGHT_RANGE_KG,
  type FieldErrors,
  type GoalField,
} from '@/features/onboarding/schemas';
import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { formatKg, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { ChoiceCard } from '@/ui/components/choice-card';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

export default function GoalStep() {
  const colors = useTheme();
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);
  const [errors, setErrors] = useState<FieldErrors<GoalField>>({});

  const personal = validatePersonal(draft, todayIso());
  if (!personal.ok) return <Redirect href="/dados" />;
  const { heightCm, weightKg, sex } = personal.value;
  const pregnant = sex === 'female' && draft.pregnantOrLactating === true;
  const availability = goalAvailability({
    bmi: computeBmi(weightKg, heightCm),
    pregnantOrLactating: pregnant,
  });
  const range = healthyWeightRange(heightCm);
  const rates = allowedWeeklyRates(weightKg);
  // Ritmo que vai valer (regra de 1%): é o que aparece marcado.
  const effectiveRate = clampWeeklyRate(draft.weeklyRateKg, weightKg);
  const target = parseDecimal(draft.targetWeightKg);
  // Só avalia o peso-meta depois de um número plausível (não a cada dígito: "8" de "80").
  const targetCheck =
    target !== null && target >= WEIGHT_RANGE_KG.min
      ? checkTargetWeight({ targetKg: target, heightCm, currentKg: weightKg })
      : null;

  const next = () => {
    const result = validateGoal(draft, personal.value, pregnant);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    update({ goal: result.value.goal, weeklyRateKg: result.value.weeklyRateKg });
    router.push('/resumo');
  };

  return (
    <Screen footer={<Button label={t.onboarding.continue} onPress={next} testID="goal-continue" />}>
      <OnboardingProgress screen="goal" />
      <View style={styles.group} accessibilityRole="radiogroup">
        <ChoiceCard
          title={t.onboarding.goal.lose}
          description={
            availability.loseBlockedBy === 'underweight'
              ? t.onboarding.goal.underweight
              : availability.loseBlockedBy === 'pregnant_or_lactating'
                ? t.onboarding.goal.pregnant
                : undefined
          }
          selected={draft.goal === 'lose'}
          disabled={!availability.lose}
          onPress={() => update({ goal: 'lose' })}
          testID="goal-lose"
        />
        <ChoiceCard
          title={t.onboarding.goal.maintain}
          selected={draft.goal === 'maintain'}
          onPress={() => update({ goal: 'maintain' })}
          testID="goal-maintain"
        />
        {errors.goal ? (
          <Text style={[styles.hint, { color: colors.danger }]} accessibilityRole="alert">
            {errors.goal}
          </Text>
        ) : null}
      </View>

      {draft.goal === 'lose' && availability.lose ? (
        <>
          {availability.alreadyHealthyNotice ? (
            <Banner message={t.onboarding.goal.alreadyHealthy} testID="already-healthy" />
          ) : null}
          <TextField
            label={t.onboarding.goal.targetLabel}
            value={draft.targetWeightKg}
            onChangeText={(text) => update({ targetWeightKg: text })}
            keyboardType="decimal-pad"
            suffix="kg"
            hint={t.onboarding.goal.targetHint(formatKg(range.minKg), formatKg(range.maxKg))}
            error={errors.targetWeightKg}
            testID="target-weight"
          />
          {targetCheck?.ok && targetCheck.lowBmiWarning ? (
            <Banner tone="warning" message={t.onboarding.goal.lowBmiWarning} />
          ) : null}
          <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.goal.rateTitle}</Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t.onboarding.goal.rateHint}
          </Text>
          <View style={styles.group} accessibilityRole="radiogroup">
            {rates.map((rate) => (
              <ChoiceCard
                key={rate}
                title={t.onboarding.goal.rateOption(formatKg(rate, 2))}
                badge={rate === RECOMMENDED_WEEKLY_RATE ? t.onboarding.goal.recommended : undefined}
                selected={effectiveRate === rate}
                onPress={() => update({ weeklyRateKg: rate })}
                testID={`rate-${rate}`}
              />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
});
