/**
 * Design system do ProjeFit (PLANO §8.9).
 *
 * - Grade de 8 pt (com meio passo de 4 pt).
 * - Cards com cantos de 16.
 * - Cores semânticas para claro/escuro. Contraste conferido (WCAG AA ≥ 4,5:1 para texto):
 *   claro  — text #111816 / bg #F4F7F5; textSecondary #5B6B66 → 5,2:1; primary #13795B → 5,0:1 no bg,
 *            branco sobre primary → 5,4:1;
 *   escuro — textSecondary #A3B3AE / bg #0B1210 → 8,7:1; primary #5EE0A6 → 11,5:1.
 * - Cores de dados (macros, IMC, refeições, alimentos) e de status no fim do arquivo, validadas
 *   com o validador da skill de dataviz (docs/DECISOES.md D-041 e D-058).
 */
import { Platform } from 'react-native';

import type { Meal } from '@/core/meals';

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
  /** Texto sobre `danger` (branco no claro, quase preto no escuro: contraste ≥ 4,5:1). */
  onDanger: string;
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
    onDanger: '#FFFFFF',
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
    onDanger: '#0B1210',
    warning: '#FDB022',
  },
};

/**
 * Cores de dados (gráficos). Validadas com o validador da skill de dataviz em 02/12/2026
 * (docs/DECISOES.md D-041): macros em ordem fixa P → C → G → Álcool, pares vizinhos da rosca
 * (com a volta) passam em daltonismo (ΔE ≥ 11) e visão normal (ΔE ≥ 21) nos dois modos.
 * Texto nunca usa a cor da série: rótulos e valores usam text/textSecondary.
 */
export interface MacroColors {
  protein: string;
  carbs: string;
  fat: string;
  alcohol: string;
}

export const macroColors: Record<ColorScheme, MacroColors> = {
  light: { protein: '#257de0', carbs: '#f47230', fat: '#00b894', alcohol: '#f2a600' },
  dark: { protein: '#338ced', carbs: '#e76624', fat: '#00a888', alcohol: '#d28e05' },
};

/**
 * Escala de IMC da OMS (§5.1): azuis (magreza, escala ordenada), verde (normal) e
 * amarelo → laranja → vermelho → vermelho-escuro (sobrepeso a obesidade III, luminosidade
 * monotônica). Sempre com o nome da classe em texto junto.
 */
export type BmiColorKey =
  | 'thinness_3'
  | 'thinness_2'
  | 'thinness_1'
  | 'normal'
  | 'overweight'
  | 'obesity_1'
  | 'obesity_2'
  | 'obesity_3';

export const bmiScaleColors: Record<ColorScheme, Record<BmiColorKey, string>> = {
  light: {
    thinness_3: '#1757ac',
    thinness_2: '#257de0',
    thinness_1: '#84b9f3',
    normal: '#008a17',
    overweight: '#f2a600',
    obesity_1: '#e4682a',
    obesity_2: '#c8363a',
    obesity_3: '#8a2224',
  },
  dark: {
    thinness_3: '#2370cd',
    thinness_2: '#519ced',
    thinness_1: '#9dc8f7',
    normal: '#0aac23',
    overweight: '#fbb315',
    obesity_1: '#f18a59',
    obesity_2: '#dc3c3d',
    obesity_3: '#b83232',
  },
};

/**
 * Pizza de refeições (§9 MealPie): um só matiz (violeta) em degraus, na ordem das refeições do app,
 * do menos ao mais contrastado com a superfície. Validado como escala ordinal nos dois modos
 * (D-058). Sempre com legenda (nome, kcal e %).
 */
export const mealColors: Record<ColorScheme, Record<Meal, string>> = {
  light: { breakfast: '#b1a3f1', lunch: '#8f7aea', dinner: '#6a4ce2', snack: '#4a2fb5' },
  dark: { breakfast: '#6b52e3', lunch: '#8a74eb', dinner: '#ab9cf2', snack: '#cfc6f8' },
};

/**
 * Pizza de alimentos (§9 FoodPie): magenta em degraus pela posição em kcal — o 1º (mais kcal) é o
 * mais contrastado com a superfície. "Outros" em cinza neutro. Validado como escala ordinal (D-058).
 */
export const foodRankColors: Record<ColorScheme, readonly string[]> = {
  light: ['#862552', '#b1356b', '#d24f86', '#e5719d', '#ef93b7'],
  dark: ['#f9c6da', '#f3a3c3', '#eb7eaa', '#e05b91', '#cc3f77'],
};

export const othersColor: Record<ColorScheme, string> = { light: '#9a9a9a', dark: '#707070' };

/**
 * Status (fixos nos dois modos, paleta da skill de dataviz): sempre com ícone e texto juntos,
 * nunca a cor sozinha. "Atenção" usa o laranja (sem vermelho gritante, §10).
 */
export const statusColors = { good: '#0aac23', attention: '#f18a59' } as const;

/**
 * Fonte dos textos dentro de SVG (eixos dos gráficos). Na web o SVG usaria a fonte padrão do
 * navegador (serifada); a mesma pilha de fontes do sistema que o React Native Web usa nos textos.
 */
export const chartFontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  default: undefined,
});
