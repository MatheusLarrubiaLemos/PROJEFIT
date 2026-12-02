import { DEFAULT_MEALS_CONFIG } from '@/core/meals';

import {
  addLogEntry,
  deleteLogEntry,
  listLogBetween,
  listLogByDate,
  updateLogEntry,
} from '../repositories/log';
import {
  deleteFood,
  getFood,
  getFoodByBarcode,
  listFoods,
  markFoodUsed,
  setFavorite,
  upsertFood,
} from '../repositories/foods';
import { getProfile, saveProfile, updateProfile } from '../repositories/profile';
import { addScan, listScans } from '../repositories/scans';
import { deleteSetting, getSetting, setSetting } from '../repositories/settings';
import { addWater, deleteWater, listWaterByDate, totalWaterMl } from '../repositories/water';
import {
  addWeight,
  deleteWeight,
  latestWeight,
  listWeights,
  updateWeight,
} from '../repositories/weights';
import type { AppDb } from '../types';
import { createTestDb } from '../testing/test-db';

let db: AppDb;
beforeEach(async () => {
  db = await createTestDb();
});

describe('perfil (linha única)', () => {
  const input = {
    sex: 'male' as const,
    birthDate: '1996-06-01',
    heightCm: 180,
    activityLevel: 'low_active' as const,
    goal: 'lose' as const,
    targetWeightKg: 80,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
  };

  it('cria com os padrões do plano, lê e atualiza', () => {
    expect(getProfile(db)).toBeUndefined();
    const created = saveProfile(db, input);
    expect(created).toMatchObject({
      id: 1,
      energyMethod: 'eer2023',
      macroPreset: 'balanced',
      pregnantOrLactating: false,
      autoLogScans: false,
      customMacros: null,
    });
    expect(getProfile(db)?.mealsConfig).toEqual(DEFAULT_MEALS_CONFIG);
    const again = saveProfile(db, { ...input, heightCm: 181 });
    expect(again.id).toBe(1);
    expect(again.heightCm).toBe(181);
    expect(
      updateProfile(db, {
        macroPreset: 'custom',
        customMacros: { proteinPct: 30, carbsPct: 40, fatPct: 30 },
      })?.customMacros,
    ).toEqual({ proteinPct: 30, carbsPct: 40, fatPct: 30 });
  });
});

describe('pesagens', () => {
  it('adiciona, lista em ordem de data, última, edita e exclui', () => {
    addWeight(db, { date: '2026-12-02', weightKg: 89.6 });
    const first = addWeight(db, { date: '2026-12-01', weightKg: 90, waistCm: 101 });
    expect(listWeights(db).map((w) => w.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(latestWeight(db)?.weightKg).toBe(89.6);
    expect(updateWeight(db, first.id, { weightKg: 90.2 })?.weightKg).toBe(90.2);
    expect(updateWeight(db, first.id, {})).toMatchObject({ weightKg: 90.2, waistCm: 101 });
    expect(updateWeight(db, first.id, { note: undefined })?.weightKg).toBe(90.2);
    deleteWeight(db, first.id);
    expect(listWeights(db)).toHaveLength(1);
  });
});

describe('alimentos', () => {
  const food = {
    id: 'off:7891000100103',
    source: 'off' as const,
    name: 'Achocolatado',
    barcode: '7891000100103',
    per100: { energy_kcal: 400, sodium_mg: 120 },
  };

  it('insere, busca por código de barras, favorita, marca uso e preserva isso ao atualizar', () => {
    upsertFood(db, food);
    expect(getFoodByBarcode(db, '7891000100103')?.name).toBe('Achocolatado');
    expect(getFood(db, food.id)?.servings).toEqual([]);
    setFavorite(db, food.id, true);
    markFoodUsed(db, food.id, '2026-12-02T12:00:00.000Z');
    const updated = upsertFood(db, {
      ...food,
      name: 'Achocolatado em pó',
      per100: { energy_kcal: 401 },
    });
    expect(updated).toMatchObject({
      name: 'Achocolatado em pó',
      isFavorite: true,
      lastUsedAt: '2026-12-02T12:00:00.000Z',
      per100: { energy_kcal: 401 },
    });
    expect(listFoods(db)).toHaveLength(1);
    // atualização sem marca/código/selos: os valores antigos não ficam
    upsertFood(db, { ...food, brand: 'X', anvisaFlags: ['sodium'] });
    const replaced = upsertFood(db, { id: food.id, source: 'off', name: 'Novo', per100: {} });
    expect(replaced).toMatchObject({
      brand: null,
      barcode: null,
      anvisaFlags: null,
      isFavorite: true,
    });
    deleteFood(db, food.id);
    expect(getFood(db, food.id)).toBeUndefined();
  });
});

describe('diário', () => {
  const entry = {
    date: '2026-12-02',
    meal: 'lunch' as const,
    foodId: 'taco:3',
    name: 'Arroz, tipo 1, cozido',
    amount: 150,
    unit: 'g' as const,
    nutrients: { energy_kcal: 192, protein_g: 3.75 },
    source: 'taco',
  };

  it('guarda a cópia congelada dos nutrientes; lista por data e por período; edita e exclui', () => {
    const a = addLogEntry(db, entry);
    addLogEntry(db, { ...entry, date: '2026-12-01', meal: 'dinner' });
    addLogEntry(db, { ...entry, date: '2026-11-20' });
    expect(listLogByDate(db, '2026-12-02')).toHaveLength(1);
    expect(listLogByDate(db, '2026-12-02')[0]?.nutrients).toEqual({
      energy_kcal: 192,
      protein_g: 3.75,
    });
    expect(listLogBetween(db, '2026-12-01', '2026-12-02').map((e) => e.date)).toEqual([
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(updateLogEntry(db, a.id, { amount: 200, confidence: 'alta' })).toMatchObject({
      amount: 200,
      confidence: 'alta',
    });
    deleteLogEntry(db, a.id);
    expect(listLogByDate(db, '2026-12-02')).toEqual([]);
  });
});

describe('água, configurações e scans', () => {
  it('água por dia', () => {
    const cup = addWater(db, '2026-12-02', 250);
    addWater(db, '2026-12-02', 500);
    addWater(db, '2026-12-01', 250);
    expect(listWaterByDate(db, '2026-12-02')).toHaveLength(2);
    expect(totalWaterMl(db, '2026-12-02')).toBe(750);
    expect(totalWaterMl(db, '2026-11-01')).toBe(0);
    deleteWater(db, cup.id);
    expect(totalWaterMl(db, '2026-12-02')).toBe(500);
  });

  it('configurações chave-valor em JSON', () => {
    expect(getSetting(db, 'theme')).toBeUndefined();
    setSetting(db, 'theme', { mode: 'dark' });
    setSetting(db, 'theme', { mode: 'system' });
    expect(getSetting(db, 'theme')).toEqual({ mode: 'system' });
    deleteSetting(db, 'theme');
    expect(getSetting(db, 'theme')).toBeUndefined();
  });

  it('registro de scans (tokens e custo)', () => {
    addScan(db, {
      mode: 'photo',
      model: 'claude-sonnet-5-5',
      latencyMs: 4200,
      inputTokens: 3600,
      outputTokens: 900,
      costUsd: 0.0162,
      status: 'ok',
      error: null,
    });
    expect(listScans(db)).toHaveLength(1);
    expect(listScans(db)[0]).toMatchObject({ mode: 'photo', status: 'ok', costUsd: 0.0162 });
  });
});
