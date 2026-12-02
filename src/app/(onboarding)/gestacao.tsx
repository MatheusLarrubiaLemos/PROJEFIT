import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { ChoiceCard } from '@/ui/components/choice-card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

export default function PregnancyStep() {
  const colors = useTheme();
  const pregnant = useOnboarding((s) => s.draft.pregnantOrLactating);
  const update = useOnboarding((s) => s.update);
  return (
    <Screen
      footer={
        <Button
          label={t.onboarding.continue}
          onPress={() => router.push('/atividade')}
          disabled={pregnant === null}
          testID="pregnancy-continue"
        />
      }>
      <OnboardingProgress screen="pregnancy" />
      <View style={styles.group} accessibilityRole="radiogroup">
        <Text style={[styles.question, { color: colors.text }]}>
          {t.onboarding.pregnancy.question}
        </Text>
        <ChoiceCard
          title={t.onboarding.pregnancy.no}
          selected={pregnant === false}
          onPress={() => update({ pregnantOrLactating: false })}
          testID="pregnant-no"
        />
        <ChoiceCard
          title={t.onboarding.pregnancy.yes}
          selected={pregnant === true}
          onPress={() => update({ pregnantOrLactating: true, goal: 'maintain' })}
          testID="pregnant-yes"
        />
      </View>
      {pregnant ? <Banner tone="warning" message={t.onboarding.pregnancy.yesNotice} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  question: { fontSize: fontSize.title, fontWeight: '600' },
});
