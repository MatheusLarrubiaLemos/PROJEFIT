import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/db/database-provider';
import { useProfile } from '@/features/profile/use-profile';
import { t } from '@/i18n';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { palettes } from '@/ui/theme';

// Ao abrir um link direto (ex.: /scanner), as abas ficam por baixo do modal.
export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = palettes[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <DatabaseProvider>
        <RootStack />
      </DatabaseProvider>
    </ThemeProvider>
  );
}

/** Sem perfil → onboarding (§8.2); com perfil → abas. */
function RootStack() {
  const hasProfile = useProfile() !== undefined;
  return (
    <Stack>
      <Stack.Protected guard={hasProfile}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="scanner/index"
          options={{ presentation: 'fullScreenModal', title: t.tabs.scanner }}
        />
        <Stack.Screen name="perfil/editar" options={{ title: t.profile.editTitle }} />
      </Stack.Protected>
      <Stack.Protected guard={!hasProfile}>
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
