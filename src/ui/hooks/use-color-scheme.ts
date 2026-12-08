import { useColorScheme as useRNColorScheme } from 'react-native';

import type { ColorScheme } from '@/ui/theme';
import { resolveScheme, useThemePreference } from '@/ui/theme-preference';

/** Esquema de cores em uso: o escolhido no Perfil, ou o do sistema ('light' | 'dark'). */
export function useColorScheme(): ColorScheme {
  const preference = useThemePreference((s) => s.preference);
  return resolveScheme(preference, useRNColorScheme() === 'dark' ? 'dark' : 'light');
}
