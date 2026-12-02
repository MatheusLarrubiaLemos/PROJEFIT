import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { ActivityLevel } from '@/core/types';
import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { ChoiceCard } from '@/ui/components/choice-card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

const LEVELS: ActivityLevel[] = ['inactive', 'low_active', 'active', 'very_active'];

export default function ActivityStep() {
  const colors = useTheme();
  const level = useOnboarding((s) => s.draft.activityLevel);
  const update = useOnboarding((s) => s.update);
  return (
    <Screen
      footer={
        <Button
          label={t.onboarding.continue}
          onPress={() => router.push('/objetivo')}
          disabled={level === null}
          testID="activity-continue"
        />
      }>
      <OnboardingProgress screen="activity" />
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {t.onboarding.activity.hint}
      </Text>
      <View style={styles.group} accessibilityRole="radiogroup">
        {LEVELS.map((l) => (
          <ChoiceCard
            key={l}
            title={t.activityLevels[l].label}
            description={t.activityLevels[l].description}
            selected={level === l}
            onPress={() => update({ activityLevel: l })}
            testID={`activity-${l}`}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  hint: { fontSize: fontSize.body },
});
