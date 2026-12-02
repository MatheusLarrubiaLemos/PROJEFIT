import { TACO, type TacoData } from '@/data/taco';

import { buildDevData, clearDevData, seedDevData } from '../dev-data';
import { getFood, listFoods, markFoodUsed, setFavorite } from '../repositories/foods';
import { listLogBetween } from '../repositories/log';
import { getSetting } from '../repositories/settings';
import { totalWaterMl } from '../repositories/water';
import { addWeight, listWeights } from '../repositories/weights';
import { seedTaco, TACO_VERSION_KEY } from '../seed-taco';
import { createTestDb } from '../testing/test-db';
import type { AppDb } from '../types';

let db: AppDb;
beforeEach(async () => {
  db = await createTestDb();
});

describe('carga da TACO (primeiro uso, em transação)', () => {
  it('carrega os 597 alimentos uma vez e marca a versão dos dados', () => {
    expect(seedTaco(db)).toEqual({ status: 'seeded', count: 597 });
    expect(listFoods(db)).toHaveLength(597);
    expect(getSetting(db, TACO_VERSION_KEY)).toBe(TACO.meta.dataVersion);
    expect(seedTaco(db)).toEqual({ status: 'up_to_date', count: 597 });
    const rice = getFood(db, 'taco:3');
    expect(rice).toMatchObject({
      source: 'taco',
      sourceId: '3',
      name: 'Arroz, tipo 1, cozido',
      category: 'Cereais e derivados',
      basis: 'g',
    });
    expect(rice?.per100.energy_kcal).toBe(128);
    // desconhecido continua ausente (≠ 0): a TACO não traz vitamina D
    expect(rice?.per100).not.toHaveProperty('vit_d_ug');
  });

  it('nova versão dos dados atualiza valores sem perder favoritos e recentes', () => {
    seedTaco(db);
    setFavorite(db, 'taco:3', true);
    markFoodUsed(db, 'taco:3', '2026-12-02T12:00:00.000Z');
    const changed: TacoData = {
      ...TACO,
      meta: { ...TACO.meta, dataVersion: 'nova' },
      foods: TACO.foods.map((f) =>
        f.number === 3 ? { ...f, per100: { ...f.per100, energy_kcal: 130 } } : f,
      ),
    };
    expect(seedTaco(db, changed).status).toBe('seeded');
    expect(getFood(db, 'taco:3')).toMatchObject({
      isFavorite: true,
      lastUsedAt: '2026-12-02T12:00:00.000Z',
      per100: expect.objectContaining({ energy_kcal: 130 }),
    });
  });

  it('itens que saíram dos dados da TACO são removidos', () => {
    seedTaco(db);
    const smaller: TacoData = {
      ...TACO,
      meta: { ...TACO.meta, dataVersion: 'menor' },
      foods: TACO.foods.filter((f) => f.number !== 591),
    };
    seedTaco(db, smaller);
    expect(getFood(db, 'taco:591')).toBeUndefined();
    expect(listFoods(db)).toHaveLength(596);
  });

  it('se algo falhar no meio, a transação desfaz tudo', () => {
    const broken: TacoData = {
      ...TACO,
      meta: { ...TACO.meta, dataVersion: 'quebrada' },
      // nome nulo viola NOT NULL no 11º alimento
      foods: TACO.foods
        .slice(0, 20)
        .map((f, i) => (i === 10 ? { ...f, name: null as unknown as string } : f)),
    };
    expect(() => seedTaco(db, broken)).toThrow();
    expect(listFoods(db)).toHaveLength(0);
    expect(getSetting(db, TACO_VERSION_KEY)).toBeUndefined();
  });
});

describe('dados de exemplo (menu de desenvolvimento)', () => {
  it('60 dias determinísticos terminando hoje, com nutrientes dos alimentos da TACO', () => {
    const a = buildDevData('2026-12-02');
    const b = buildDevData('2026-12-02');
    expect(a).toEqual(b);
    const dates = new Set(a.logs.map((l) => l.date));
    expect(dates.size).toBe(60);
    expect([...dates].sort()[0]).toBe('2026-10-04');
    expect(a.weights[0]?.date).toBe('2026-10-04');
    expect(a.weights[a.weights.length - 1]?.date).toBe('2026-12-02');
    expect(a.weights.length).toBeGreaterThan(35);
    const rice = a.logs.find((l) => l.foodId === 'taco:3');
    expect(rice?.nutrients.energy_kcal).toBeCloseTo((128 * (rice?.amount ?? 0)) / 100, 9);
    expect(a.logs.every((l) => l.id.startsWith('dev-'))).toBe(true);
    // horários locais do aparelho: café às 7h, jantar às 20h
    const breakfast = a.logs.find((l) => l.meal === 'breakfast');
    const dinner = a.logs.find((l) => l.meal === 'dinner');
    expect(new Date(breakfast?.createdAt ?? '').getHours()).toBe(7);
    expect(new Date(dinner?.createdAt ?? '').getHours()).toBe(20);
  });

  it('grava, substitui e apaga só os dados de exemplo', () => {
    addWeight(db, { date: '2026-12-02', weightKg: 88.8 }); // dado real
    const data = seedDevData(db, '2026-12-02');
    expect(listWeights(db)).toHaveLength(data.weights.length + 1);
    expect(listLogBetween(db, '2026-10-04', '2026-12-02')).toHaveLength(data.logs.length);
    expect(totalWaterMl(db, '2026-12-02')).toBeGreaterThanOrEqual(1000);
    seedDevData(db, '2026-12-02'); // de novo: substitui, não duplica
    expect(listWeights(db)).toHaveLength(data.weights.length + 1);
    clearDevData(db);
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([88.8]);
    expect(listLogBetween(db, '2000-01-01', '2100-01-01')).toEqual([]);
  });
});
