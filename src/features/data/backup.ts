/**
 * Backup e restauração em JSON, e "apagar todos os dados" (§8.8, LGPD §11).
 *
 * - O backup leva tudo o que é da pessoa: perfil, pesagens, diário, água, dias completos,
 *   receitas e refeições salvas, alimentos criados/lidos/baixados, favoritos e "usado por último"
 *   da TACO, histórico do scanner e preferências. Fica de fora a fila de fotos (imagens grandes)
 *   e o que é do aparelho (versão da TACO embutida, identificador do aparelho no scanner).
 * - Restaurar confere o arquivo inteiro (zod) antes de mexer no banco e troca tudo numa transação:
 *   arquivo inválido não apaga nada.
 */
import { and, eq, ne, notInArray } from 'drizzle-orm';
import { z } from 'zod';

import { NUTRIENT_CODES } from '@/core/nutrients';
import {
  ACTIVITY_LEVELS,
  BASIS,
  CONFIDENCE,
  ENERGY_METHODS,
  FOOD_SOURCES,
  GOALS,
  MACRO_PRESETS,
  MEAL_CODES,
  RECIPE_KINDS,
  SCAN_MODES,
  SCAN_STATUS,
  SEX,
  diaryDays,
  foods,
  logEntries,
  profile,
  recipeItems,
  recipes,
  scanQueue,
  scans,
  settings,
  waterEntries,
  weightEntries,
} from '@/db/schema';
import { TACO_VERSION_KEY } from '@/db/seed-taco';
import type { AppDb } from '@/db/types';
import { DEVICE_ID_KEY } from '@/features/scanner/save';

export const BACKUP_APP = 'projefit';
export const BACKUP_VERSION = 1;

/** Preferências que são do aparelho, não da pessoa: nem vão no backup nem são apagadas. */
const DEVICE_SETTINGS = [TACO_VERSION_KEY, DEVICE_ID_KEY];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timestamp = z.string().min(10).max(40);
const nullableText = z.string().max(2000).nullable();
const id = z.string().min(1).max(200);
const finite = z.number().finite();
const nutrientMap = z.partialRecord(z.enum(NUTRIENT_CODES), finite);
const hhmm = z.string().regex(/^\d{2}:\d{2}$/);

const profileSchema = z.object({
  id: z.number().int(),
  sex: z.enum(SEX),
  birthDate: isoDate,
  heightCm: finite,
  activityLevel: z.enum(ACTIVITY_LEVELS),
  goal: z.enum(GOALS),
  targetWeightKg: finite.nullable(),
  weeklyRateKg: finite,
  energyMethod: z.enum(ENERGY_METHODS),
  macroPreset: z.enum(MACRO_PRESETS),
  customMacros: z.object({ proteinPct: finite, carbsPct: finite, fatPct: finite }).nullable(),
  pregnantOrLactating: z.boolean(),
  maintenanceOverrideKcal: finite.nullable(),
  waterGoalMl: z.number().int().nullable(),
  autoLogScans: z.boolean(),
  mealsConfig: z.object({
    snacksEnabled: z.boolean(),
    windows: z.object({
      breakfast: hhmm,
      lunch: hhmm,
      afternoonSnack: hhmm,
      dinner: hhmm,
      lateSnack: hhmm,
    }),
  }),
  consentAt: timestamp.nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const weightSchema = z.object({
  id,
  date: isoDate,
  weightKg: finite,
  waistCm: finite.nullable(),
  bodyFatPct: finite.nullable(),
  note: nullableText,
  createdAt: timestamp,
});

const foodSchema = z.object({
  id,
  source: z.enum(FOOD_SOURCES),
  sourceId: nullableText,
  name: z.string().min(1).max(500),
  nameEn: nullableText,
  brand: nullableText,
  barcode: nullableText,
  category: nullableText,
  basis: z.enum(BASIS),
  per100: nutrientMap,
  servings: z.array(z.object({ label: z.string().max(200), amount: finite })),
  novaGroup: z.number().int().nullable(),
  nutriscore: nullableText,
  anvisaFlags: z.array(z.enum(['added_sugars', 'saturated_fat', 'sodium'])).nullable(),
  imageUrl: nullableText,
  isFavorite: z.boolean(),
  lastUsedAt: timestamp.nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

/** TACO: o alimento vem embutido no app; o backup só leva o que a pessoa marcou. */
const tacoUsageSchema = z.object({
  id,
  isFavorite: z.boolean(),
  lastUsedAt: timestamp.nullable(),
});

const itemFields = {
  foodId: id.nullable(),
  name: z.string().min(1).max(500),
  brand: nullableText,
  amount: finite,
  unit: z.enum(BASIS),
  servingLabel: nullableText,
  nutrients: nutrientMap,
  source: z.string().min(1).max(50),
};

const logSchema = z.object({
  id,
  date: isoDate,
  meal: z.enum(MEAL_CODES),
  ...itemFields,
  confidence: z.enum(CONFIDENCE).nullable(),
  scanId: id.nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const scanSchema = z.object({
  id,
  createdAt: timestamp,
  mode: z.enum(SCAN_MODES),
  model: nullableText,
  latencyMs: z.number().int().nullable(),
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  costUsd: finite.nullable(),
  status: z.enum(SCAN_STATUS),
  error: nullableText,
});

const waterSchema = z.object({ id, date: isoDate, ml: z.number().int(), createdAt: timestamp });
const settingSchema = z.object({ key: z.string().min(1).max(200), value: z.unknown() });
const daySchema = z.object({ date: isoDate, completedAt: timestamp });
const recipeSchema = z.object({
  id,
  kind: z.enum(RECIPE_KINDS),
  name: z.string().min(1).max(500),
  yieldG: finite.nullable(),
  portions: z.number().int().nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
const recipeItemSchema = z.object({
  id,
  recipeId: id,
  position: z.number().int(),
  ...itemFields,
});

export const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: timestamp,
  data: z.object({
    profile: z.array(profileSchema).max(1),
    weights: z.array(weightSchema),
    foods: z.array(foodSchema),
    tacoUsage: z.array(tacoUsageSchema),
    log: z.array(logSchema),
    scans: z.array(scanSchema),
    water: z.array(waterSchema),
    settings: z.array(settingSchema),
    diaryDays: z.array(daySchema),
    recipes: z.array(recipeSchema),
    recipeItems: z.array(recipeItemSchema),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

export function createBackup(db: AppDb, exportedAt: string): Backup {
  const allFoods = db.select().from(foods).all();
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt,
    data: {
      profile: db.select().from(profile).all(),
      weights: db.select().from(weightEntries).all(),
      foods: allFoods.filter((f) => f.source !== 'taco'),
      tacoUsage: allFoods
        .filter((f) => f.source === 'taco' && (f.isFavorite || f.lastUsedAt !== null))
        .map((f) => ({ id: f.id, isFavorite: f.isFavorite, lastUsedAt: f.lastUsedAt })),
      log: db.select().from(logEntries).all(),
      scans: db.select().from(scans).all(),
      water: db.select().from(waterEntries).all(),
      settings: db.select().from(settings).where(notInArray(settings.key, DEVICE_SETTINGS)).all(),
      diaryDays: db.select().from(diaryDays).all(),
      recipes: db.select().from(recipes).all(),
      recipeItems: db.select().from(recipeItems).all(),
    },
  };
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: 'json' | 'format' };

/** Lê o texto do arquivo: JSON válido e no formato do backup. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, reason: 'json' };
  }
  const parsed = backupSchema.safeParse(json);
  return parsed.success ? { ok: true, backup: parsed.data } : { ok: false, reason: 'format' };
}

/**
 * Apaga tudo o que é da pessoa (o app volta ao onboarding). A TACO embutida fica, sem favoritos
 * nem "usado por último"; os alimentos de outras fontes vão embora.
 */
export function deleteAllData(db: AppDb): void {
  db.transaction((tx) => wipe(tx));
}

function wipe(db: AppDb): void {
  db.delete(logEntries).run();
  db.delete(weightEntries).run();
  db.delete(waterEntries).run();
  db.delete(scans).run();
  db.delete(scanQueue).run();
  db.delete(diaryDays).run();
  db.delete(recipeItems).run();
  db.delete(recipes).run();
  db.delete(foods).where(ne(foods.source, 'taco')).run();
  db.update(foods)
    .set({ isFavorite: false, lastUsedAt: null })
    .where(eq(foods.source, 'taco'))
    .run();
  db.delete(settings).where(notInArray(settings.key, DEVICE_SETTINGS)).run();
  db.delete(profile).run();
}

/** Troca os dados pelos do backup (já conferido por `parseBackup`). */
export function restoreBackup(db: AppDb, backup: Backup): void {
  const d = backup.data;
  db.transaction((tx) => {
    wipe(tx);
    for (const row of d.profile) tx.insert(profile).values(row).run();
    for (const row of d.weights) tx.insert(weightEntries).values(row).run();
    // A TACO já está no banco (embutida): o backup só traz as marcações dela, logo abaixo.
    for (const row of d.foods) if (row.source !== 'taco') tx.insert(foods).values(row).run();
    for (const usage of d.tacoUsage) {
      tx.update(foods)
        .set({ isFavorite: usage.isFavorite, lastUsedAt: usage.lastUsedAt })
        .where(and(eq(foods.id, usage.id), eq(foods.source, 'taco')))
        .run();
    }
    for (const row of d.log) tx.insert(logEntries).values(row).run();
    for (const row of d.scans) tx.insert(scans).values(row).run();
    for (const row of d.water) tx.insert(waterEntries).values(row).run();
    for (const row of d.settings) {
      if (DEVICE_SETTINGS.includes(row.key)) continue;
      tx.insert(settings).values(row).run();
    }
    for (const row of d.diaryDays) tx.insert(diaryDays).values(row).run();
    for (const row of d.recipes) tx.insert(recipes).values(row).run();
    for (const row of d.recipeItems) tx.insert(recipeItems).values(row).run();
  });
}
