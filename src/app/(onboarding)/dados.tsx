import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { todayIso } from '@/core/dates';
import {
  validatePersonal,
  type FieldErrors,
  type PersonalField,
} from '@/features/onboarding/schemas';
import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { maskBrDate } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { ChoiceCard } from '@/ui/components/choice-card';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

export default function PersonalStep() {
  const colors = useTheme();
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);
  const [errors, setErrors] = useState<FieldErrors<PersonalField>>({});

  const next = () => {
    const result = validatePersonal(draft, todayIso());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (result.value.sex === 'female') router.push('/gestacao');
    else {
      update({ pregnantOrLactating: false });
      router.push('/atividade');
    }
  };

  return (
    <Screen
      footer={<Button label={t.onboarding.continue} onPress={next} testID="personal-continue" />}>
      <OnboardingProgress screen="personal" />
      <View style={styles.group} accessibilityRole="radiogroup">
        <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.personal.sexLabel}</Text>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t.onboarding.personal.sexHint}
        </Text>
        <ChoiceCard
          title={t.sex.male}
          selected={draft.sex === 'male'}
          onPress={() => update({ sex: 'male' })}
          testID="sex-male"
        />
        <ChoiceCard
          title={t.sex.female}
          selected={draft.sex === 'female'}
          onPress={() => update({ sex: 'female' })}
          testID="sex-female"
        />
        {errors.sex ? (
          <Text style={[styles.hint, { color: colors.danger }]} accessibilityRole="alert">
            {errors.sex}
          </Text>
        ) : null}
      </View>
      <TextField
        label={t.onboarding.personal.birthLabel}
        value={draft.birthDate}
        onChangeText={(text) => update({ birthDate: maskBrDate(text) })}
        placeholder={t.onboarding.personal.birthPlaceholder}
        keyboardType="number-pad"
        maxLength={10}
        error={errors.birthDate}
        testID="birth-date"
      />
      <TextField
        label={t.onboarding.personal.heightLabel}
        value={draft.heightCm}
        onChangeText={(text) => update({ heightCm: text })}
        keyboardType="decimal-pad"
        suffix="cm"
        error={errors.heightCm}
        testID="height"
      />
      <TextField
        label={t.onboarding.personal.weightLabel}
        value={draft.weightKg}
        onChangeText={(text) => update({ weightKg: text })}
        keyboardType="decimal-pad"
        suffix="kg"
        error={errors.weightKg}
        testID="weight"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
});
