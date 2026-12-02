import { Stack } from 'expo-router';

import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';

export const unstable_settings = {
  anchor: 'boas-vindas',
};

/** Onboarding (§8.2): boas-vindas → dados → gestação → atividade → objetivo → resumo → consentimento. */
export default function OnboardingLayout() {
  const colors = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerBackTitle: t.onboarding.back,
      }}>
      <Stack.Screen name="boas-vindas" options={{ title: t.appName }} />
      <Stack.Screen name="dados" options={{ title: t.onboarding.personal.title }} />
      <Stack.Screen name="gestacao" options={{ title: t.onboarding.pregnancy.title }} />
      <Stack.Screen name="atividade" options={{ title: t.onboarding.activity.title }} />
      <Stack.Screen name="objetivo" options={{ title: t.onboarding.goal.title }} />
      <Stack.Screen name="resumo" options={{ title: t.onboarding.summary.title }} />
      <Stack.Screen name="consentimento" options={{ title: t.onboarding.consent.title }} />
    </Stack>
  );
}
