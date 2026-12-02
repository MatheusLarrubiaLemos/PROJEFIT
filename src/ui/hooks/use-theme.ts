import { palettes, type Palette } from '@/ui/theme';

import { useColorScheme } from './use-color-scheme';

/** Paleta semântica do tema atual (claro/escuro). */
export function useTheme(): Palette {
  return palettes[useColorScheme()];
}
