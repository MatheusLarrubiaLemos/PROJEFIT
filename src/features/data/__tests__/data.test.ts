import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood, setFavorite, markFoodUsed, upsertFood } from '@/db/repositories/foods';
import { addLogEntry, listLogByDate } from '@/db/repositories/log';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { listRecipes, saveRecipe } from '@/db/repositories/recipes';
import { getSetting, setSetting } from '@/db/repositories/settings';
import { addWeight, listWeights } from '@/db/repositories/weights';
import { scanQueue } from '@/db/schema';
import { seedTaco, TACO_VERSION_KEY } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { DEVICE_ID_KEY } from '@/features/scanner/save';

import { createBackup, deleteAllData, parseBackup, restoreBackup } from '../backup';
import { csvCell, csvNumber, diaryCsv, weightsCsv } from '../csv';

const TODAY = '2026-12-08';
let db: AppDb;

function fill(target: AppDb) {
  saveProfile(target, {
    sex: 'female',
    birthDate: '1990-05-10',
    heightCm: 165,
    activityLevel: 'active',
    goal: 'lose',
    targetWeightKg: 60,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  addWeight(target, { date: '2026-12-01', weightKg: 70.4, note: 'manhã; "jejum"' });
  addWeight(target, { date: '2026-11-30', weightKg: 70.9 });
  addLogEntry(target, {
    date: '2026-12-01',
    meal: 'lunch',
    foodId: 'taco:3',
    name: 'Arroz, tipo 1, cozido',
    brand: null,
    amount: 150,
    unit: 'g',
    servingLabel: null,
    nutrients: { energy_kcal: 192.3, protein_g: 3.75 },
    source: 'taco',
    confidence: null,
    scanId: null,
  });
  upsertFood(target, {
    id: 'custom:1',
    source: 'custom',
    name: 'Bolo da vó',
    basis: 'g',
    per100: { energy_kcal: 350 },
    servings: [{ label: '1 fatia', amount: 60 }],
  });
  setFavorite(target, 'taco:3', true);
  markFoodUsed(target, 'taco:3', '2026-12-01T12:00:00.000Z');
  saveRecipe(target, {
    kind: 'recipe',
    name: 'Sopa',
    items: [
      {
        foodId: null,
        name: 'Legumes',
        brand: null,
        amount: 300,
        unit: 'g',
        servingLabel: null,
        nutrients: { energy_kcal: 90 },
        source: 'quick',
      },
    ],
  });
  setSetting(target, 'weighReminder', { enabled: true, weekday: 2, time: '07:00' });
  setSetting(target, DEVICE_ID_KEY, 'aparelho-a');
  target
    .insert(scanQueue)
    .values({
      id: 'q1',
      createdAt: '2026-12-01T12:00:00.000Z',
      date: '2026-12-01',
      meal: 'lunch',
      imageBase64: 'AAAA',
      width: 10,
      height: 10,
    })
    .run();
}

beforeEach(async () => {
  db = await createTestDb();
  seedTaco(db);
});

describe('CSV', () => {
  it('células e números', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('diz "oi"')).toBe('"diz ""oi"""');
    expect(csvCell('linha\nnova')).toBe('"linha\nnova"');
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell(-2.5)).toBe('-2,5');
    expect(csvNumber(1234.5)).toBe('1234,5');
    expect(csvNumber(0.1 + 0.2)).toBe('0,3');
  });

  it('diário e pesagens, em ordem de data, com BOM e ponto e vírgula', () => {
    fill(db);
    const diary = diaryCsv(listLogByDate(db, '2026-12-01'));
    expect(diary.startsWith('﻿Data;Refeição;Alimento;')).toBe(true);
    const [, row] = diary.split('\r\n');
    expect(row).toMatch(/^2026-12-01;Almoço;Arroz, tipo 1, cozido;;150;g;;taco;192,3;3,75;;/);

    const weights = weightsCsv(listWeights(db));
    expect(weights.split('\r\n')).toEqual([
      '﻿Data;Peso (kg);Cintura (cm);Gordura corporal (%);Observação',
      '2026-11-30;70,9;;;',
      '2026-12-01;70,4;;;"manhã; ""jejum"""',
      '',
    ]);
  });
});

describe('backup', () => {
  it('ida e volta: o banco novo fica igual, sem a fila de fotos nem o que é do aparelho', async () => {
    fill(db);
    const backup = createBackup(db, '2026-12-08T10:00:00.000Z');
    expect(backup.data.foods.map((f) => f.source).sort()).toEqual(['custom', 'recipe']);
    expect(backup.data.tacoUsage).toEqual([
      { id: 'taco:3', isFavorite: true, lastUsedAt: '2026-12-01T12:00:00.000Z' },
    ]);
    expect(backup.data.settings.map((s) => s.key)).toEqual(['weighReminder']);

    const other = await createTestDb();
    seedTaco(other);
    setSetting(other, DEVICE_ID_KEY, 'aparelho-b');
    addWeight(other, { date: '2025-01-01', weightKg: 99 });
    const parsed = parseBackup(JSON.stringify(backup), TODAY);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    restoreBackup(other, parsed.backup);

    expect(getProfile(other)?.heightCm).toBe(165);
    expect(listWeights(other).map((w) => w.weightKg)).toEqual([70.9, 70.4]);
    expect(listLogByDate(other, '2026-12-01')[0]?.nutrients).toEqual({
      energy_kcal: 192.3,
      protein_g: 3.75,
    });
    expect(getFood(other, 'custom:1')?.servings).toEqual([{ label: '1 fatia', amount: 60 }]);
    expect(getFood(other, 'taco:3')?.isFavorite).toBe(true);
    expect(listRecipes(other, 'recipe')[0]?.items).toHaveLength(1);
    expect(getSetting(other, 'weighReminder')).toEqual({
      enabled: true,
      weekday: 2,
      time: '07:00',
    });
    expect(getSetting(other, DEVICE_ID_KEY)).toBe('aparelho-b');
    expect(getSetting(other, TACO_VERSION_KEY)).toBeTruthy();
    expect(createBackup(other, backup.exportedAt)).toEqual(backup);
  });

  it('arquivo inválido não passa', () => {
    expect(parseBackup('{', TODAY)).toEqual({ ok: false, reason: 'json' });
    expect(parseBackup('{"app":"outro"}', TODAY)).toEqual({ ok: false, reason: 'format' });
    const backup = createBackup(db, '2026-12-08T10:00:00.000Z');
    expect(parseBackup(JSON.stringify({ ...backup, version: 2 }), TODAY).ok).toBe(false);
    const broken = { ...backup, data: { ...backup.data, weights: [{ id: 'x', date: 'ontem' }] } };
    expect(parseBackup(JSON.stringify(broken), TODAY).ok).toBe(false);
    expect(parseBackup(`﻿${JSON.stringify(backup)}`, TODAY).ok).toBe(true);
  });

  it('dados que o app não consegue usar não passam (arquivo editado à mão)', () => {
    fill(db);
    const backup = createBackup(db, '2026-12-08T10:00:00.000Z');
    const [profileRow] = backup.data.profile;
    if (!profileRow) throw new Error('sem perfil');
    const withProfile = (patch: Partial<typeof profileRow>) =>
      JSON.stringify({
        ...backup,
        data: { ...backup.data, profile: [{ ...profileRow, ...patch }] },
      });
    expect(parseBackup(withProfile({}), TODAY).ok).toBe(true);
    expect(parseBackup(withProfile({ birthDate: '2015-01-01' }), TODAY).ok).toBe(false);
    expect(parseBackup(withProfile({ birthDate: '2026-02-30' }), TODAY).ok).toBe(false);
    expect(parseBackup(withProfile({ heightCm: 0 }), TODAY).ok).toBe(false);
    expect(parseBackup(withProfile({ maintenanceOverrideKcal: 0 }), TODAY).ok).toBe(false);
    expect(parseBackup(withProfile({ weeklyRateKg: 3 }), TODAY).ok).toBe(false);
    expect(
      parseBackup(
        withProfile({
          macroPreset: 'custom',
          customMacros: { proteinPct: 50, carbsPct: 50, fatPct: 50 },
        }),
        TODAY,
      ).ok,
    ).toBe(false);
    expect(parseBackup(JSON.stringify({ ...backup, exportedAt: 'ontem!!' }), TODAY).ok).toBe(false);
  });

  it('restaurar não mexe na fila de fotos (ela não vai no backup)', () => {
    fill(db);
    restoreBackup(db, createBackup(db, '2026-12-08T10:00:00.000Z'));
    expect(db.select().from(scanQueue).all()).toHaveLength(1);
  });

  it('falha no meio da restauração não apaga nada', () => {
    fill(db);
    const backup = createBackup(db, '2026-12-08T10:00:00.000Z');
    const first = backup.data.weights[0];
    if (!first) throw new Error('sem pesagem');
    // id repetido: a segunda inserção falha
    const dup = { ...backup, data: { ...backup.data, weights: [first, first] } };
    expect(() => restoreBackup(db, dup)).toThrow();
    expect(listWeights(db)).toHaveLength(2);
    expect(getProfile(db)).toBeDefined();
  });
});

describe('apagar todos os dados', () => {
  it('volta ao início, mantém a TACO limpa e o que é do aparelho', () => {
    fill(db);
    deleteAllData(db);
    expect(getProfile(db)).toBeUndefined();
    expect(listWeights(db)).toEqual([]);
    expect(listLogByDate(db, '2026-12-01')).toEqual([]);
    expect(getFood(db, 'custom:1')).toBeUndefined();
    expect(listRecipes(db, 'recipe')).toEqual([]);
    expect(getFood(db, 'taco:3')).toMatchObject({ isFavorite: false, lastUsedAt: null });
    expect(db.select().from(scanQueue).all()).toEqual([]);
    expect(getSetting(db, 'weighReminder')).toBeUndefined();
    expect(getSetting(db, DEVICE_ID_KEY)).toBe('aparelho-a');
    expect(getSetting(db, TACO_VERSION_KEY)).toBeTruthy();
  });
});
