import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { todayIso } from '@/core/dates';
import { useDb } from '@/db/db-context';
import { nowIso } from '@/db/ids';
import { completeOnboarding } from '@/features/onboarding/complete';
import { previewDraft } from '@/features/onboarding/preview';
import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';
import { useOnboarding } from '@/features/onboarding/store';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing } from '@/ui/theme';

/** Consentimento explícito (LGPD, §10) antes de gravar qualquer dado. */
export default function ConsentStep() {
  const colors = useTheme();
  const db = useDb();
  const draft = useOnboarding((s) => s.draft);
  const reset = useOnboarding((s) => s.reset);
  const [agreed, setAgreed] = useState(false);
  const today = todayIso();
  const preview = previewDraft(draft, today);
  if (!preview) return <Redirect href="/boas-vindas" />;

  const finish = () => {
    completeOnboarding(
      db,
      {
        personal: preview.personal,
        pregnantOrLactating: preview.pregnantOrLactating,
        activityLevel: preview.activityLevel,
        goal: preview.goal,
        consentAt: nowIso(),
      },
      today,
    );
    reset();
    router.replace('/');
  };

  const c = t.onboarding.consent;
  return (
    <Screen
      footer={
        <Button label={c.finish} onPress={finish} disabled={!agreed} testID="consent-finish" />
      }>
      <OnboardingProgress screen="consent" />
      <Card>
        {[c.sensitive, c.stays, c.leaves, c.rights, c.noTracking].map((line) => (
          <Text key={line} style={[styles.body, { color: colors.text }]}>
            {line}
          </Text>
        ))}
      </Card>
      <Pressable
        onPress={() => setAgreed((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel={c.agree}
        testID="consent-checkbox"
        style={styles.checkRow}>
        <MaterialCommunityIcons
          name={agreed ? 'checkbox-marked' : 'checkbox-blank-outline'}
          size={28}
          color={agreed ? colors.primary : colors.textSecondary}
        />
        <View style={styles.flex}>
          <Text style={[styles.body, { color: colors.text }]}>{c.agree}</Text>
        </View>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, lineHeight: 24 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget,
  },
  flex: { flex: 1 },
});
