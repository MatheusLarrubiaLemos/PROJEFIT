import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

import { OnboardingProgress } from '@/features/onboarding/onboarding-progress';

export default function WelcomeStep() {
  const colors = useTheme();
  return (
    <Screen
      footer={<Button label={t.onboarding.welcome.start} onPress={() => router.push('/dados')} />}>
      <OnboardingProgress screen="welcome" />
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {t.onboarding.welcome.title}
      </Text>
      <Text style={[styles.body, { color: colors.text }]}>{t.onboarding.welcome.body}</Text>
      <Banner message={t.disclaimer} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.headline, fontWeight: '700' },
  body: { fontSize: fontSize.body, lineHeight: 24 },
});
