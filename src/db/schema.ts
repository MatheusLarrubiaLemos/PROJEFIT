/**
 * Banco local (SQLite + Drizzle) — PLANO §4.
 * Datas do diário em 'YYYY-MM-DD' (fuso do aparelho); timestamps em ISO.
 * `NutrientMap`: chave ausente = desconhecido (≠ 0).
 * As migrations em /drizzle são geradas com `npx drizzle-kit generate` a partir deste arquivo.
 */
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { AnvisaNutrient } from '@/core/anvisa';
import type { MealsConfig } from '@/core/meals';
import type { NutrientMap } from '@/core/nutrients';
import type { MacroSplit } from '@/core/types';

export const SEX = ['male', 'female'] as const;
export const ACTIVITY_LEVELS = ['inactive', 'low_active', 'active', 'very_active'] as const;
export const GOALS = ['lose', 'maintain'] as const;
export const ENERGY_METHODS = ['eer2023', 'mifflin'] as const;
export const MACRO_PRESETS = ['balanced', 'high_protein', 'high_carb', 'custom'] as const;
export const FOOD_SOURCES = ['taco', 'off', 'usda', 'custom', 'label', 'ai'] as const;
export const BASIS = ['g', 'ml'] as const;
export const MEAL_CODES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const CONFIDENCE = ['alta', 'media', 'baixa'] as const;
export const SCAN_MODES = ['photo', 'text', 'label', 'barcode'] as const;
export const SCAN_STATUS = ['ok', 'error', 'not_food'] as const;

export interface Serving {
  label: string;
  /** Quantidade em g ou mL (conforme a base do alimento). */
  amount: number;
}

/** Perfil: linha única (id = 1). */
export const profile = sqliteTable('profile', {
  id: integer('id').primaryKey(),
  sex: text('sex', { enum: SEX }).notNull(),
  birthDate: text('birth_date').notNull(),
  heightCm: real('height_cm').notNull(),
  activityLevel: text('activity_level', { enum: ACTIVITY_LEVELS }).notNull(),
  goal: text('goal', { enum: GOALS }).notNull(),
  targetWeightKg: real('target_weight_kg'),
  weeklyRateKg: real('weekly_rate_kg').notNull().default(0.5),
  energyMethod: text('energy_method', { enum: ENERGY_METHODS }).notNull().default('eer2023'),
  macroPreset: text('macro_preset', { enum: MACRO_PRESETS }).notNull().default('balanced'),
  customMacros: text('custom_macros', { mode: 'json' }).$type<MacroSplit>(),
  pregnantOrLactating: integer('pregnant_or_lactating', { mode: 'boolean' })
    .notNull()
    .default(false),
  maintenanceOverrideKcal: real('maintenance_override_kcal'),
  waterGoalMl: integer('water_goal_ml'),
  autoLogScans: integer('auto_log_scans', { mode: 'boolean' }).notNull().default(false),
  mealsConfig: text('meals_config', { mode: 'json' }).$type<MealsConfig>().notNull(),
  consentAt: text('consent_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const weightEntries = sqliteTable(
  'weight_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    weightKg: real('weight_kg').notNull(),
    waistCm: real('waist_cm'),
    bodyFatPct: real('body_fat_pct'),
    note: text('note'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('weight_entries_date_idx').on(t.date)],
);

/** Alimentos: TACO embutida ('taco:12'), Open Food Facts, USDA, do usuário, de rótulo ou da IA. */
export const foods = sqliteTable(
  'foods',
  {
    id: text('id').primaryKey(),
    source: text('source', { enum: FOOD_SOURCES }).notNull(),
    sourceId: text('source_id'),
    name: text('name').notNull(),
    nameEn: text('name_en'),
    brand: text('brand'),
    barcode: text('barcode'),
    category: text('category'),
    basis: text('basis', { enum: BASIS }).notNull().default('g'),
    per100: text('per100', { mode: 'json' }).$type<NutrientMap>().notNull(),
    servings: text('servings', { mode: 'json' })
      .$type<Serving[]>()
      .notNull()
      .$defaultFn(() => []),
    novaGroup: integer('nova_group'),
    nutriscore: text('nutriscore'),
    anvisaFlags: text('anvisa_flags', { mode: 'json' }).$type<AnvisaNutrient[]>(),
    imageUrl: text('image_url'),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    lastUsedAt: text('last_used_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('foods_barcode_idx').on(t.barcode), index('foods_source_idx').on(t.source)],
);

/** Diário. `nutrients` é uma cópia congelada (snapshot): mudar o alimento depois não muda o histórico. */
export const logEntries = sqliteTable(
  'log_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    meal: text('meal', { enum: MEAL_CODES }).notNull(),
    foodId: text('food_id'),
    name: text('name').notNull(),
    brand: text('brand'),
    amount: real('amount').notNull(),
    unit: text('unit', { enum: BASIS }).notNull(),
    servingLabel: text('serving_label'),
    nutrients: text('nutrients', { mode: 'json' }).$type<NutrientMap>().notNull(),
    source: text('source').notNull(),
    confidence: text('confidence', { enum: CONFIDENCE }),
    scanId: text('scan_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('log_entries_date_idx').on(t.date)],
);

export const scans = sqliteTable('scans', {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  mode: text('mode', { enum: SCAN_MODES }).notNull(),
  model: text('model'),
  latencyMs: integer('latency_ms'),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  costUsd: real('cost_usd'),
  status: text('status', { enum: SCAN_STATUS }).notNull(),
  error: text('error'),
});

export const waterEntries = sqliteTable(
  'water_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    ml: integer('ml').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('water_entries_date_idx').on(t.date)],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).$type<unknown>(),
});

export type ProfileRow = typeof profile.$inferSelect;
export type NewProfile = typeof profile.$inferInsert;
export type WeightEntry = typeof weightEntries.$inferSelect;
export type NewWeightEntry = typeof weightEntries.$inferInsert;
export type FoodRow = typeof foods.$inferSelect;
export type NewFood = typeof foods.$inferInsert;
export type LogEntry = typeof logEntries.$inferSelect;
export type NewLogEntry = typeof logEntries.$inferInsert;
export type ScanRow = typeof scans.$inferSelect;
export type WaterEntry = typeof waterEntries.$inferSelect;
