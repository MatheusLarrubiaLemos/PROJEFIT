/**
 * @jest-environment node
 *
 * Fluxo completo sem rede: o cliente do app fala com o handler real do servidor (a resposta da IA
 * é a fixture simulada), e o resultado passa pela sessão, pela revisão e pelo "Salvar".
 */
import { scaleNutrients } from '@/core/portion';
import { getFood, listRecentFoods } from '@/db/repositories/foods';
import { listLogByDate } from '@/db/repositories/log';
import { enqueueScan, listQueue } from '@/db/repositories/scan-queue';
import { listScans } from '@/db/repositories/scans';
import type { FoodRow } from '@/db/schema';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { createAnalyzeHandler } from '@/server/analyze';
import { ScanError, type ScanResult } from '@/server/claude';
import { createTacoIndex } from '@/server/matching';
import { createRateLimiter } from '@/server/rate-limit';
import type { MealAnalysis } from '@/server/schemas';
import type { UsdaFood } from '@/server/usda';
import pratoFeito from '@/server/__tests__/fixtures/ai-prato-feito.json';
import usdaQuinoa from '@/server/__tests__/fixtures/usda-quinoa.json';
import { t } from '@/i18n';

import { analyzeRemote, type AnalyzeBody, type AnalyzeClientOptions } from '../api';
import { itemNutrients, reviewItemFromFood } from '../review';
import { getDeviceId, removeSavedEntries, saveReviewedItems } from '../save';
import { runScan, useScanSession, type ScanInputDraft } from '../session';

const TOKEN = 'token-do-app';
const tacoIndex = createTacoIndex();
const photo: ScanInputDraft = {
  mode: 'photo',
  image: {
    data: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]).toString(
      'base64',
    ),
    mediaType: 'image/jpeg',
  },
  previewUri: 'file:///cache/foto.jpg',
};
const target = { date: '2026-12-03', meal: 'lunch' as const };

/** `fetch` do app ligado direto ao handler do servidor. */
function serverFetch(scan: () => Promise<ScanResult>) {
  const handler = createAnalyzeHandler({
    appToken: TOKEN,
    scan,
    searchUsda: async (q) => (q.includes('quinoa') ? (usdaQuinoa.foods as UsdaFood[]) : []),
    limiter: createRateLimiter(),
    tacoIndex: () => tacoIndex,
    log: () => undefined,
  });
  return (async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(new Request(new URL(String(input), 'http://localhost:8081'), init))) as typeof fetch;
}

const viaServer =
  (scan: () => Promise<ScanResult>) => (body: AnalyzeBody, options: AnalyzeClientOptions) =>
    analyzeRemote(body, { ...options, fetchImpl: serverFetch(scan), appToken: TOKEN });

const okScan = async (): Promise<ScanResult> => ({
  analysis: pratoFeito as MealAnalysis,
  model: 'claude-sonnet-5-5',
  usage: { inputTokens: 3100, outputTokens: 850, costUsd: 0.0147 },
});

let db: AppDb;
beforeEach(async () => {
  db = await createTestDb();
  seedTaco(db);
  useScanSession.getState().reset();
});

describe('scanner de ponta a ponta (sem rede)', () => {
  it('foto → revisão preenchida, custo registrado em scans', async () => {
    let clock = 1_000;
    await runScan(db, photo, target, {
      analyze: viaServer(okScan),
      now: () => new Date((clock += 1500)),
    });
    const s = useScanSession.getState();
    expect(s.phase).toBe('done');
    expect(s.isFood).toBe(true);
    expect(s.meal).toBe('lunch');
    expect(s.items.map((i) => i.label)).toEqual([
      'Arroz branco cozido',
      'Feijão carioca cozido',
      'Bife de contra-filé grelhado',
      'Quinoa cozida',
      'Alimento sem correspondência (teste)',
    ]);
    expect(s.notes).toEqual([pratoFeito.notes_pt, t.scanner.discarded(1)]);

    const [scan] = listScans(db);
    expect(scan).toMatchObject({
      id: s.scanId,
      mode: 'photo',
      model: 'claude-sonnet-5-5',
      inputTokens: 3100,
      outputTokens: 850,
      costUsd: 0.0147,
      status: 'ok',
      error: null,
    });
    expect(scan.latencyMs).toBeGreaterThan(0);
  });

  it('ajustar, trocar, remover, adicionar e salvar: diário com a cópia dos nutrientes', async () => {
    await runScan(db, photo, target, { analyze: viaServer(okScan) });
    const session = useScanSession.getState();
    const [rice, beans, , quinoa, unknown] = session.items;

    session.step(rice.key, 10); // 150 → 160 g
    session.multiply(beans.key, 2); // 100 → 200 g
    session.remove(unknown.key);
    const otherBean = beans.options.find((o) => o.foodId !== beans.choice.foodId);
    if (otherBean) session.swap(beans.key, otherBean.foodId);
    const pao = getFood(db, 'taco:53') as FoodRow;
    session.addFood(pao, 'manual-1');

    const { items, scanId } = useScanSession.getState();
    expect(items).toHaveLength(5);
    const entries = saveReviewedItems(db, { items, date: target.date, meal: 'dinner', scanId });

    const log = listLogByDate(db, target.date);
    expect(log.map((e) => e.id)).toEqual(entries.map((e) => e.id));
    expect(log.every((e) => e.meal === 'dinner' && e.scanId === scanId)).toBe(true);
    for (const [i, entry] of log.entries()) {
      expect(entry.nutrients).toEqual(itemNutrients(items[i]));
      expect(entry.amount).toBe(items[i].amount);
    }
    expect(log[0]).toMatchObject({ name: 'Arroz, tipo 1, cozido', amount: 160, source: 'taco' });
    // Quantidade mudou: a medida caseira da IA ("4 colheres de sopa") não vale mais.
    expect(log[0].servingLabel).toBeNull();
    expect(log[0].nutrients).toEqual(scaleNutrients(rice.choice.per100, 160));
    expect(log[1].amount).toBe(200);
    // Quantidade estimada mantida: a medida caseira acompanha.
    expect(log[2].servingLabel).toBe('1 bife médio');
    expect(log[2].confidence).toBe('media');

    // USDA vira alimento local com nome em português (Recentes).
    expect(log[3]).toMatchObject({ name: 'Quinoa cozida', foodId: 'usda:168917', source: 'usda' });
    expect(getFood(db, 'usda:168917')).toMatchObject({
      source: 'usda',
      sourceId: '168917',
      name: 'Quinoa cozida',
      nameEn: 'Quinoa, cooked',
      per100: quinoa.choice.per100,
    });
    expect(log[4]).toMatchObject({ foodId: 'taco:53', confidence: null, amount: 100 });
    expect(listRecentFoods(db).map((f) => f.id)).toEqual(
      expect.arrayContaining(['taco:3', 'usda:168917', 'taco:53']),
    );

    removeSavedEntries(db, entries);
    expect(listLogByDate(db, target.date)).toEqual([]);
  });

  it('item da IA salvo vira alimento "ai:" com os valores estimados', async () => {
    await runScan(db, photo, target, { analyze: viaServer(okScan) });
    const { items, scanId } = useScanSession.getState();
    const unknown = items[4];
    saveReviewedItems(db, { items: [unknown], date: target.date, meal: 'lunch', scanId });
    const food = getFood(db, unknown.choice.foodId);
    expect(food).toMatchObject({
      source: 'ai',
      name: 'Alimento sem correspondência (teste)',
      basis: 'ml',
      per100: unknown.choice.per100,
    });
  });

  it('alimento USDA/IA que já existe não é sobrescrito ao salvar de novo', async () => {
    await runScan(db, photo, target, { analyze: viaServer(okScan) });
    const quinoa = useScanSession.getState().items[3];
    expect(quinoa.choice.source).toBe('usda');
    saveReviewedItems(db, { items: [quinoa], date: target.date, meal: 'lunch', scanId: null });
    const saved = getFood(db, quinoa.choice.foodId) as FoodRow;
    // Depois, o mesmo alimento escolhido na busca ("Adicionar item") volta com o nome em pt.
    const fromSearch = reviewItemFromFood(saved, 'k-busca');
    saveReviewedItems(db, { items: [fromSearch], date: target.date, meal: 'dinner', scanId: null });
    expect(getFood(db, quinoa.choice.foodId)).toMatchObject({
      name: saved.name,
      nameEn: saved.nameEn,
      servings: saved.servings,
    });
    expect(saved.nameEn).toBe('Quinoa, cooked');
  });

  it('erro da IA: fase de erro com a mensagem do servidor e falha registrada', async () => {
    await runScan(db, photo, target, {
      analyze: viaServer(async () => {
        throw new ScanError('timeout', 'tempo');
      }),
    });
    const s = useScanSession.getState();
    expect(s.phase).toBe('error');
    expect(s.error).toEqual({ code: 'timeout', message: t.scanner.errors.timeout });
    expect(listScans(db)[0]).toMatchObject({ status: 'error', error: 'timeout', costUsd: null });
  });

  it('uma análise antiga que volta depois de outra começar não substitui a atual', async () => {
    let releaseFirst: () => void = () => undefined;
    const slow = runScan(db, photo, target, {
      analyze: async (body, options) => {
        await new Promise<void>((resolve) => (releaseFirst = resolve));
        return viaServer(okScan)(body, options);
      },
    });
    await runScan(db, { mode: 'text', text: 'arroz e feijão' }, target, {
      analyze: viaServer(async () => ({
        analysis: { is_food: false, items: [], meal_type_guess: 'unknown', notes_pt: '' },
        model: 'claude-haiku-5-5',
        usage: { inputTokens: 1, outputTokens: 1, costUsd: 0 },
      })),
    });
    releaseFirst();
    await slow;
    const s = useScanSession.getState();
    expect(s.input?.mode).toBe('text');
    expect(s.isFood).toBe(false);
    expect(s.items).toEqual([]);
    // As duas foram cobradas: as duas ficam em `scans` (D-086).
    expect(
      listScans(db)
        .map((scan) => scan.status)
        .sort(),
    ).toEqual(['not_food', 'ok']);
  });

  it('o identificador do aparelho é criado uma vez e reaproveitado', () => {
    const first = getDeviceId(db);
    expect(first).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(getDeviceId(db)).toBe(first);
  });
});

describe('fila de fotos', () => {
  it('a foto sai da fila só quando a análise dá certo', async () => {
    const queued = enqueueScan(db, {
      ...target,
      imageBase64: photo.mode === 'photo' ? photo.image.data : '',
      width: 10,
      height: 10,
    });
    const fromQueue: ScanInputDraft = { ...photo, mode: 'photo', queueId: queued.id };
    await runScan(db, fromQueue, target, {
      analyze: async () => ({ ok: false, code: 'offline', message: 'sem rede' }),
    });
    expect(listQueue(db).map((r) => r.id)).toEqual([queued.id]);
    await runScan(db, fromQueue, target, { analyze: viaServer(okScan) });
    expect(useScanSession.getState().phase).toBe('done');
    expect(listQueue(db)).toEqual([]);
  });
});
