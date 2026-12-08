import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DatabaseProvider } from '@/db/database-provider';
import { useProfile } from '@/features/profile/use-profile';
import { NotificationSetup } from '@/features/reminders/notification-setup';
import { isFromScanner, isScanPick } from '@/features/scanner/pick';
import { ThemeSync } from '@/features/settings/appearance';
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
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <DatabaseProvider>
          <RootStack />
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

/** Sem perfil → onboarding (§8.2); com perfil → abas. */
function RootStack() {
  const hasProfile = useProfile() !== undefined;
  return (
    <>
      <ThemeSync />
      {hasProfile ? <NotificationSetup /> : null}
      <Stack>
        <Stack.Protected guard={hasProfile}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="scanner/index"
            options={{ presentation: 'fullScreenModal', headerShown: false, title: t.tabs.scanner }}
          />
          {/* Abertas por cima do scanner (modal): modais também, sem depender do que está embaixo. */}
          <Stack.Screen
            name="scanner/revisar"
            options={{ presentation: 'modal', title: t.scanner.reviewTitle }}
          />
          <Stack.Screen
            name="scanner/descrever"
            options={{ presentation: 'modal', title: t.scanner.describeTitle }}
          />
          <Stack.Screen
            name="scanner/rotulo"
            options={{ presentation: 'modal', title: t.foodForm.labelTitle }}
          />
          <Stack.Screen name="perfil/editar" options={{ title: t.profile.editTitle }} />
          <Stack.Screen
            name="diario/adicionar"
            options={{ presentation: 'modal', title: t.diary.addTitle }}
          />
          <Stack.Screen
            name="diario/buscar"
            options={({ route }) => ({
              // "Adicionar item" da revisão (modal) abre a busca por cima dela.
              presentation: isScanPick(route.params) ? 'modal' : 'card',
              title: t.diary.searchTitle,
            })}
          />
          {/* Produto lido, rótulo ou cadastro à mão abertos pelo scanner: modal por cima dele. */}
          <Stack.Screen
            name="diario/alimento/[id]"
            options={({ route }) => ({
              presentation: isFromScanner(route.params) ? 'modal' : 'card',
              title: t.diary.detailTitle,
            })}
          />
          <Stack.Screen
            name="diario/novo-alimento"
            options={({ route }) => ({
              presentation: isFromScanner(route.params) ? 'modal' : 'card',
              title: t.foodForm.newTitle,
            })}
          />
          <Stack.Screen
            name="diario/editar-alimento/[id]"
            options={({ route }) => ({
              presentation: isFromScanner(route.params) ? 'modal' : 'card',
              title: t.foodForm.editTitle,
            })}
          />
          <Stack.Screen name="diario/item/[id]" options={{ title: t.diary.editTitle }} />
          <Stack.Screen name="diario/rapido" options={{ title: t.diary.quickTitle }} />
          <Stack.Screen name="diario/refeicoes" options={{ title: t.diary.savedMeals.title }} />
          <Stack.Screen name="diario/copiar" options={{ title: t.diary.copyMeal.title }} />
          <Stack.Screen name="diario/receita" options={{ title: t.diary.recipe.title }} />
          <Stack.Screen name="scanner/fila" options={{ title: t.scanner.queue.title }} />
          <Stack.Screen name="perfil/metodologia" options={{ title: t.methodology.title }} />
          <Stack.Screen name="perfil/sobre" options={{ title: t.about.title }} />
          <Stack.Screen
            name="progresso/registrar"
            options={{ presentation: 'modal', title: t.progress.newTitle }}
          />
          <Stack.Screen name="progresso/pesagem/[id]" options={{ title: t.progress.editTitle }} />
          <Stack.Screen
            name="nutrientes/[code]"
            options={{ title: t.nutrientsScreen.detailTitle }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!hasProfile}>
          <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
