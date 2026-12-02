import { useColorScheme as useRNColorScheme } from 'react-native';

import type { ColorScheme } from '@/ui/theme';

/** Esquema de cores do sistema, normalizado para 'light' | 'dark'. */
export function useColorScheme(): ColorScheme {
  return useRNColorScheme() === 'dark' ? 'dark' : 'light';
}
