/**
 * Design system do ProjeFit (PLANO §8.9).
 *
 * - Grade de 8 pt (com meio passo de 4 pt).
 * - Cards com cantos de 16.
 * - Cores semânticas para claro/escuro. Contraste conferido (WCAG AA ≥ 4,5:1 para texto):
 *   claro  — text #111816 / bg #F4F7F5; textSecondary #5B6B66 → 5,2:1; primary #13795B → 5,0:1 no bg,
 *            branco sobre primary → 5,4:1;
 *   escuro — textSecondary #A3B3AE / bg #0B1210 → 8,7:1; primary #5EE0A6 → 11,5:1.
 * - As cores dos macronutrientes e da escala de IMC são definidas junto com os gráficos (Fases 3–4).
 */

export const spacing = {
  half: 4,
  one: 8,
  two: 16,
  three: 24,
  four: 32,
  six: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  card: 16,
  pill: 999,
} as const;

/** Tamanhos-base; o sistema operacional escala com a fonte do usuário (allowFontScaling). */
export const fontSize = {
  caption: 12,
  small: 14,
  body: 16,
  title: 20,
  headline: 24,
  display: 32,
} as const;

/** Alvo mínimo de toque (PLANO §1.7: ≥ 44 pt). */
export const minTouchTarget = 44;

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  danger: string;
  warning: string;
}

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    background: '#F4F7F5',
    surface: '#FFFFFF',
    surfaceAlt: '#E9EFEC',
    border: '#D5DED9',
    text: '#111816',
    textSecondary: '#5B6B66',
    primary: '#13795B',
    onPrimary: '#FFFFFF',
    danger: '#B42318',
    warning: '#B54708',
  },
  dark: {
    background: '#0B1210',
    surface: '#151D1A',
    surfaceAlt: '#1E2824',
    border: '#2A3631',
    text: '#EEF3F1',
    textSecondary: '#A3B3AE',
    primary: '#5EE0A6',
    onPrimary: '#0B1210',
    danger: '#F97066',
    warning: '#FDB022',
  },
};
