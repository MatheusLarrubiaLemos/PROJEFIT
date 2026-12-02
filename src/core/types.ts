/**
 * Tipos de domínio do motor nutricional (PLANO §4 e §5).
 * `src/core` é puro: sem React, Expo ou React Native (regra §1.7).
 */

/** Sexo biológico — as equações e as DRIs dependem dele. Não usar 'M'/'F' (em pt-BR "M" é mulher). */
export type Sex = 'male' | 'female';

/** Categorias de atividade física (PAL de adultos, §5.2). */
export type ActivityLevel = 'inactive' | 'low_active' | 'active' | 'very_active';

export type Goal = 'lose' | 'maintain';

export type EnergyMethod = 'eer2023' | 'mifflin';

export type MacroPreset = 'balanced' | 'high_protein' | 'high_carb' | 'custom';

/** Ritmos de perda oferecidos (kg por semana, §5.3). */
export type WeeklyRateKg = 0.25 | 0.5 | 0.75 | 1.0;

/** Distribuição de energia entre macronutrientes, em % (soma 100). */
export interface MacroSplit {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

/** Data de calendário no formato 'YYYY-MM-DD'. */
export type IsoDate = string;
