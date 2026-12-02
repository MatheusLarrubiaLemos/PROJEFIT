import { Tabs, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { ScannerTabButton } from '@/ui/components/scanner-tab-button';
import { TabBarIcon } from '@/ui/components/tab-bar-icon';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

const TAB_BAR_HEIGHT = 60;

/** Abas (PLANO §8.1): Hoje · Progresso · [Scanner — botão central] · Nutrientes · Perfil. */
export default function TabLayout() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        // Barra mais alta que o padrão (49) para caber ícone + rótulo de 12/16 sem cortar
        // descendentes ("j", "g"); a altura informada já inclui a área segura de baixo.
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: TAB_BAR_HEIGHT + insets.bottom,
        },
        tabBarLabelStyle: { fontSize: fontSize.caption, lineHeight: 16 },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.today,
          tabBarIcon: ({ color, size }) => (
            <TabBarIcon name="silverware-fork-knife" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="progresso"
        options={{
          title: t.tabs.progress,
          tabBarIcon: ({ color, size }) => (
            <TabBarIcon name="chart-line" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: t.tabs.scanner,
          tabBarButton: () => <ScannerTabButton onPress={() => router.push('/scanner')} />,
        }}
      />
      <Tabs.Screen
        name="nutrientes"
        options={{
          title: t.tabs.nutrients,
          tabBarIcon: ({ color, size }) => (
            <TabBarIcon name="food-apple-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ color, size }) => (
            <TabBarIcon name="account-circle-outline" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
