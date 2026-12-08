/**
 * Tema escolhido no Perfil: 'system' segue o celular. Fica num store (o layout raiz, fora do
 * banco, lê daqui); a cópia gravada nas preferências é sincronizada por `ThemeSync`.
 */
import { create } from 'zustand';

import type { ColorScheme } from './theme';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const useThemePreference = create<{ preference: ThemePreference }>(() => ({
  preference: 'system',
}));

/** Esquema final: a escolha da pessoa, ou o do sistema. */
export function resolveScheme(preference: ThemePreference, system: ColorScheme): ColorScheme {
  return preference === 'system' ? system : preference;
}
