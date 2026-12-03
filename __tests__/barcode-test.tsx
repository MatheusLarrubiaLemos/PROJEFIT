/**
 * Fase 7 — Código de barras (§7.8) e rótulo (§7.9) pelo app real, sobre um banco sql.js. A câmera
 * é simulada (o teste entrega a leitura do código); o Open Food Facts responde com os JSONs reais
 * de `src/core/__tests__/fixtures/off`; a leitura do rótulo pela IA é SIMULADA, com os valores do
 * leite condensado da mesma marca no OFF (fixture documentada em `src/server/__tests__/fixtures`).
 */
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import type { PropsWithChildren } from 'react';

import leiteIntegral from '@/core/__tests__/fixtures/off/leite-integral.json';
import margarina from '@/core/__tests__/fixtures/off/margarina.json';
import naoEncontrado from '@/core/__tests__/fixtures/off/nao-encontrado.json';
import nescau from '@/core/__tests__/fixtures/off/nescau.json';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood, getFoodByBarcode } from '@/db/repositories/foods';
import { listLogByDate } from '@/db/repositories/log';
import { saveProfile } from '@/db/repositories/profile';
import { listScans } from '@/db/repositories/scans';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { OFF_PRODUCT_URL } from '@/features/barcode/off-client';
import { useLabelSession } from '@/features/scanner/label-session';
import type { LabelExtraction, LabelResponse } from '@/server/contract';
import rotuloLeiteCondensado from '@/server/__tests__/fixtures/ai-rotulo-leite-condensado.json';
import { t } from '@/i18n';
import { useToast } from '@/ui/toast';

let mockDb: AppDb | null = null;
jest.mock('@/db/database-provider', () => ({
  DatabaseProvider: ({ children }: PropsWithChildren) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DbContext } = require('@/db/db-context');
    return <DbContext.Provider value={mockDb}>{children}</DbContext.Provider>;
  },
}));

/** O que a tela passou para a câmera na última renderização (leitura de código, tipos). */
const mockCamera: {
  onBarcodeScanned?: (result: { type: string; data: string }) => void;
  settings?: unknown;
} = {};
jest.mock('expo-camera', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  /* eslint-enable @typescript-eslint/no-require-imports */
  function MockCameraView({
    ref,
    onCameraReady,
    onBarcodeScanned,
    barcodeScannerSettings,
  }: {
    ref?: React.Ref<unknown>;
    onCameraReady?: () => void;
    onBarcodeScanned?: (result: { type: string; data: string }) => void;
    barcodeScannerSettings?: unknown;
  }) {
    mockCamera.onBarcodeScanned = onBarcodeScanned;
    mockCamera.settings = barcodeScannerSettings;
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => ({ uri: 'file:///rotulo.jpg', width: 3024, height: 4032 }),
    }));
    React.useEffect(() => onCameraReady?.(), [onCameraReady]);
    return <View testID="camera-view" />;
  }
  return {
    CameraView: MockCameraView,
    useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
  };
});

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

jest.mock('expo-image-manipulator', () => {
  const image = {
    width: 960,
    height: 1280,
    saveAsync: async () => ({
      uri: 'file:///cache/rotulo.jpg',
      width: 960,
      height: 1280,
      base64: '/9j/4AAQSkZJRgABAQAAAQABAAD',
    }),
  };
  const context = { resize: () => context, renderAsync: async () => image };
  return { ImageManipulator: { manipulate: () => context }, SaveFormat: { JPEG: 'jpeg' } };
});

const db = () => mockDb as AppDb;
const today = todayIso();
const MARGARINA = '7893000394209';
const LEITE = '7898215151708';
const NESCAU = '7891000412855';
/** Código válido (dígito verificador 0) que o OFF não conhece. */
const DESCONHECIDO = '7890000000000';
const LABEL = rotuloLeiteCondensado as LabelExtraction;

type OffReply = { status: number; body: unknown } | 'offline' | 'hang';
/** Respostas do OFF por código; sem resposta definida, o OFF devolve o 404 real. */
let off: Record<string, OffReply> = {};
let offCalls: { ean: string; headers: Record<string, string> }[] = [];
let analyzeReplies: { status: number; body: unknown }[] = [];
/** Libera a resposta de um código em 'hang' (rede lenta). */
let releaseHang: () => void = () => {};
let sentBodies: Record<string, unknown>[] = [];

const reply = ({ status, body }: { status: number; body: unknown }) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => body,
});

const fetchMock = jest.fn(
  async (url: string, init?: { body?: string; headers?: Record<string, string> }) => {
    if (url.startsWith(OFF_PRODUCT_URL)) {
      const ean = decodeURIComponent(url.slice(OFF_PRODUCT_URL.length + 1).split('?')[0]);
      offCalls.push({ ean, headers: init?.headers ?? {} });
      const answer = off[ean] ?? { status: 404, body: naoEncontrado };
      if (answer === 'offline') throw new TypeError('Network request failed');
      if (answer === 'hang') {
        await new Promise<void>((resolve) => (releaseHang = resolve));
        return reply({ status: 200, body: margarina });
      }
      return reply(answer);
    }
    sentBodies.push(JSON.parse(init?.body ?? '{}') as Record<string, unknown>);
    return reply(analyzeReplies.shift() ?? { status: 500, body: {} });
  },
);

function labelResponse(label: LabelExtraction = LABEL): LabelResponse {
  return {
    scanId: 'scan-rotulo',
    label,
    warnings: [],
    model: 'claude-sonnet-5-5',
    promptVersion: 'teste',
    latencyMs: 3100,
    usage: { inputTokens: 2500, outputTokens: 400, costUsd: 0.011 },
  };
}

const ILLEGIBLE: LabelExtraction = {
  legible: false,
  product_name: '',
  brand: '',
  basis: 'g',
  serving_size: null,
  serving_description: '',
  per_100: {
    energy_kcal: 0,
    carbs_g: 0,
    total_sugars_g: null,
    added_sugars_g: null,
    protein_g: 0,
    fat_g: 0,
    sat_fat_g: null,
    trans_fat_g: null,
    fiber_g: null,
    sodium_mg: null,
  },
  other_nutrients: [],
};

beforeEach(async () => {
  mockDb = await createTestDb();
  saveProfile(mockDb, {
    sex: 'female',
    birthDate: '1990-05-10',
    heightCm: 165,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: 62,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  off = {};
  offCalls = [];
  analyzeReplies = [];
  sentBodies = [];
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockCamera.onBarcodeScanned = undefined;
  useToast.getState().hide();
  useLabelSession.getState().reset();
});

async function flushMicrotasks() {
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

async function settle() {
  await act(async () => {
    jest.runOnlyPendingTimers();
    await flushMicrotasks();
  });
}

async function openScanner(tab: 'barcode' | 'label') {
  await renderRouter('./src/app', {
    initialUrl: `/scanner?tab=${tab}&date=${today}&meal=breakfast`,
  });
  await settle();
}

/** A câmera lê um código (o mesmo callback que o expo-camera chama). */
async function scan(data: string, type = 'ean13') {
  await act(async () => {
    mockCamera.onBarcodeScanned?.({ type, data });
    await flushMicrotasks();
  });
}

const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

const value = (testID: string) => screen.getByTestId(testID).props.value as string;

describe('Fase 7 — código de barras (§7.8)', () => {
  it('produto do Open Food Facts: lê, abre com lupa, NOVA e fonte, e vai para o diário', async () => {
    off[MARGARINA] = { status: 200, body: margarina };
    await openScanner('barcode');
    expect(mockCamera.settings).toEqual({ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] });
    expect(screen.getByText(t.barcode.hint)).toBeTruthy();
    expect(screen.queryByTestId('scanner-shutter')).toBeNull();

    // A câmera entrega a mesma leitura várias vezes seguidas: uma busca só.
    await act(async () => {
      mockCamera.onBarcodeScanned?.({ type: 'ean13', data: MARGARINA });
      mockCamera.onBarcodeScanned?.({ type: 'ean13', data: MARGARINA });
      await flushMicrotasks();
    });
    expect(offCalls).toHaveLength(1);
    expect(offCalls[0].headers['user-agent']).toMatch(/^ProjeFit\//);

    expect(screen.getByTestId('food-detail')).toBeTruthy();
    expect(screen.getByText('Margarina Cremosa com Sal')).toBeTruthy();
    expect(screen.getByText(`🔍 ${t.anvisa.saturated_fat}`)).toBeTruthy();
    expect(screen.getByText(`🔍 ${t.anvisa.sodium}`)).toBeTruthy();
    expect(screen.getByTestId('food-nova-note')).toBeTruthy();
    expect(screen.getByTestId('food-attribution')).toBeTruthy();
    expect(screen.getByTestId('food-image')).toBeTruthy();
    expect(screen.getByTestId('food-edit')).toBeTruthy();
    // margarina: sem proteína e carboidrato no OFF → sem conferência de kcal
    expect(screen.queryByTestId('food-energy-warning')).toBeNull();
    // porção da embalagem: 1 colher de sopa (10 g)
    expect(value('food-amount')).toBe('10');

    await fireEvent.press(screen.getByTestId('food-add'));
    expect(screen).toHavePathname('/');
    const [entry] = listLogByDate(db(), today);
    expect(entry).toMatchObject({
      foodId: `off:${MARGARINA}`,
      source: 'off',
      amount: 10,
      meal: 'breakfast',
    });
    // 10 g × 720 kcal/100 g = 72 kcal; sódio 0,6 g/100 g = 600 mg → 60 mg
    expect(entry.nutrients.energy_kcal).toBeCloseTo(72, 9);
    expect(entry.nutrients.sodium_mg).toBeCloseTo(60, 9);
  });

  it('volta do produto com a embalagem na frente: não reabre; depois abre do cache, offline', async () => {
    off[LEITE] = { status: 200, body: leiteIntegral };
    await openScanner('barcode');
    await scan(LEITE);
    expect(screen.getByText('Leite Integral Piracanjuba')).toBeTruthy();
    // leite: mL, porção de 300 mL
    expect(screen.getByText(t.diary.per100('58', 'mL'), { exact: false })).toBeTruthy();

    // Sem adiantar o relógio: a câmera volta e lê o mesmo código logo em seguida.
    await act(async () => {
      router.back();
      await flushMicrotasks();
    });
    expect(screen.queryByTestId('food-detail')).toBeNull();
    await scan(LEITE);
    expect(screen.queryByTestId('food-detail')).toBeNull();

    off[LEITE] = 'offline';
    await wait(2500);
    await scan(LEITE);
    expect(screen.getByText('Leite Integral Piracanjuba')).toBeTruthy();
    expect(offCalls).toHaveLength(1);
  });

  it('cadastro só com o produto preparado: "Usar os valores do produto preparado"', async () => {
    off[NESCAU] = { status: 200, body: nescau };
    await openScanner('barcode');
    await scan(NESCAU);
    expect(screen.getByTestId('barcode-incomplete')).toBeTruthy();
    expect(screen.getByText(t.barcode.incompleteText('Achocolatado em pó Nescau'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('barcode-prepared'));
    expect(screen.getByText(t.barcode.preparedName('Achocolatado em pó Nescau'))).toBeTruthy();
    // preparado com leite: valores por 100 mL
    expect(getFood(db(), `off:${NESCAU}`)).toMatchObject({
      basis: 'ml',
      per100: { energy_kcal: 86 },
    });
  });

  it('sem internet: explica e "Tentar de novo" busca outra vez', async () => {
    off[MARGARINA] = 'offline';
    await openScanner('barcode');
    await scan(MARGARINA);
    expect(screen.getByText(t.barcode.errors.offline)).toBeTruthy();
    off[MARGARINA] = { status: 200, body: margarina };
    await fireEvent.press(screen.getByTestId('barcode-retry'));
    await settle();
    expect(screen.getByText('Margarina Cremosa com Sal')).toBeTruthy();
    expect(offCalls).toHaveLength(2);
  });

  it('rede lenta: "Cancelar" volta a ler e a resposta atrasada não abre nada', async () => {
    off[MARGARINA] = 'hang';
    await openScanner('barcode');
    await scan(MARGARINA);
    expect(screen.getByText(t.barcode.searching)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('barcode-cancel'));
    expect(screen.queryByText(t.barcode.searching)).toBeNull();
    await act(async () => {
      releaseHang();
      await flushMicrotasks();
    });
    expect(screen.queryByTestId('food-detail')).toBeNull();
    expect(screen).toHavePathname('/scanner');
  });

  it('"Corrigir dados" de um produto do OFF sem macros: corrige a marca sem inventar valores', async () => {
    off[MARGARINA] = { status: 200, body: margarina };
    await openScanner('barcode');
    await scan(MARGARINA);
    await fireEvent.press(screen.getByTestId('food-edit'));
    // proteína e carboidrato não existem no OFF: ficam vazios e opcionais
    expect(value('food-form-protein_g')).toBe('');
    await fireEvent.changeText(screen.getByTestId('food-form-brand'), 'Qualy (Brasil)');
    await fireEvent.changeText(screen.getByTestId('food-form-serving-amount'), '15');
    await fireEvent.press(screen.getByTestId('food-form-save'));
    expect(screen.getByTestId('food-detail')).toBeTruthy();
    const food = getFood(db(), `off:${MARGARINA}`);
    expect(food).toMatchObject({
      brand: 'Qualy (Brasil)',
      servings: [
        { label: '1 colher de sopa', amount: 15 },
        { label: t.barcode.wholePackage, amount: 500 },
      ],
    });
    expect(food?.per100.protein_g).toBeUndefined();
    // a porção corrigida já vem escolhida no detalhe
    expect(value('food-amount')).toBe('15');
  });

  it('"Digitar": código inválido avisa; espaços são ignorados', async () => {
    off[MARGARINA] = { status: 200, body: margarina };
    await openScanner('barcode');
    await fireEvent.press(screen.getByTestId('scanner-type-code'));
    await fireEvent.changeText(screen.getByTestId('barcode-code'), '7893000394208');
    await fireEvent.press(screen.getByTestId('barcode-search'));
    expect(screen.getByText(t.barcode.invalidCode)).toBeTruthy();
    expect(offCalls).toEqual([]);
    await fireEvent.changeText(screen.getByTestId('barcode-code'), '7893 0003 94209');
    await fireEvent.press(screen.getByTestId('barcode-search'));
    await settle();
    expect(screen.getByText('Margarina Cremosa com Sal')).toBeTruthy();
  });

  it('não encontrado → "Preencher à mão" → salvar → "Corrigir dados" com aviso de kcal', async () => {
    await openScanner('barcode');
    await scan(DESCONHECIDO);
    expect(screen.getByText(t.barcode.notFoundText(DESCONHECIDO))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('barcode-manual'));
    expect(screen).toHavePathname('/diario/novo-alimento');
    expect(screen.getByText(t.foodForm.barcode(DESCONHECIDO))).toBeTruthy();

    await fireEvent.press(screen.getByTestId('food-form-save'));
    expect(screen.getByText(t.foodForm.errors.name)).toBeTruthy();
    expect(screen.getAllByText(t.foodForm.errors.required)).toHaveLength(4);

    await fireEvent.changeText(screen.getByTestId('food-form-name'), 'Leite condensado');
    await fireEvent.changeText(screen.getByTestId('food-form-energy_kcal'), '305');
    await fireEvent.changeText(screen.getByTestId('food-form-carbs_g'), '55');
    await fireEvent.changeText(screen.getByTestId('food-form-protein_g'), '8');
    await fireEvent.changeText(screen.getByTestId('food-form-fat_g'), '6');
    await fireEvent.changeText(screen.getByTestId('food-form-serving-label'), '1 colher de sopa');
    await fireEvent.changeText(screen.getByTestId('food-form-serving-amount'), '20');
    await fireEvent.press(screen.getByTestId('food-form-save'));

    const food = getFoodByBarcode(db(), DESCONHECIDO);
    expect(food).toMatchObject({
      source: 'custom',
      name: 'Leite condensado',
      basis: 'g',
      servings: [{ label: '1 colher de sopa', amount: 20 }],
    });
    expect(food?.per100).toEqual({ energy_kcal: 305, carbs_g: 55, protein_g: 8, fat_g: 6 });
    expect(screen.getByTestId('food-detail')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('food-edit'));
    expect(screen.getByTestId('food-edit-hint')).toBeTruthy();
    expect(value('food-form-energy_kcal')).toBe('305');
    await fireEvent.changeText(screen.getByTestId('food-form-energy_kcal'), '450');
    // 4 × 8 + 4 × 55 + 9 × 6 = 306 kcal
    expect(screen.getByText(t.barcode.energyMismatch('450', '306'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('food-form-save'));
    expect(screen.getByTestId('food-detail')).toBeTruthy();
    expect(screen.getByTestId('food-energy-warning')).toBeTruthy();
    expect(getFoodByBarcode(db(), DESCONHECIDO)?.per100.energy_kcal).toBe(450);
  });

  it('"Adicionar → Código de barras" abre o scanner na aba de código', async () => {
    await renderRouter('./src/app', { initialUrl: `/diario/adicionar?date=${today}&meal=lunch` });
    await fireEvent.press(screen.getByTestId('add-barcode'));
    await settle();
    expect(screen).toHavePathname('/scanner');
    expect(screen.getByText(t.barcode.hint)).toBeTruthy();
    expect(screen.getByTestId('scanner-type-code')).toBeTruthy();
  });
});

describe('Fase 7 — rótulo (§7.9, leitura da IA simulada)', () => {
  it('não encontrado → "Fotografar o rótulo" → conferir e salvar; o código passa a abrir o alimento', async () => {
    await openScanner('barcode');
    await scan(DESCONHECIDO);
    await fireEvent.press(screen.getByTestId('barcode-label'));
    expect(screen.getByText(t.labelScan.hint)).toBeTruthy();
    expect(screen.getByTestId('scanner-label-barcode')).toBeTruthy();

    analyzeReplies = [{ status: 200, body: labelResponse() }];
    await fireEvent.press(screen.getByTestId('scanner-shutter'));
    await settle();
    expect(screen).toHavePathname('/scanner/rotulo');
    expect(sentBodies[0]).toMatchObject({
      mode: 'label',
      image: { mediaType: 'image/jpeg', data: '/9j/4AAQSkZJRgABAQAAAQABAAD' },
    });
    expect(listScans(db())[0]).toMatchObject({
      id: 'scan-rotulo',
      mode: 'label',
      status: 'ok',
      costUsd: 0.011,
    });

    expect(screen.getByTestId('label-review-hint')).toBeTruthy();
    expect(value('food-form-name')).toBe('Leite condensado');
    expect(value('food-form-brand')).toBe('Piracanjuba');
    expect(value('food-form-energy_kcal')).toBe('305');
    expect(value('food-form-sodium_mg')).toBe('125');
    expect(value('food-form-serving-amount')).toBe('20');
    expect(screen.getByText(t.foodForm.otherNutrients(1))).toBeTruthy();
    // 305 declaradas × 306 calculadas: dentro da margem, sem aviso
    expect(screen.queryByTestId('food-form-energy')).toBeNull();
    // erro de leitura na conferência: o aviso acompanha a correção
    await fireEvent.changeText(screen.getByTestId('food-form-energy_kcal'), '3050');
    expect(screen.getByTestId('food-form-energy')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('food-form-energy_kcal'), '305');
    expect(screen.queryByTestId('food-form-energy')).toBeNull();

    await fireEvent.press(screen.getByTestId('food-form-save'));
    const food = getFoodByBarcode(db(), DESCONHECIDO);
    expect(food).toMatchObject({ source: 'label', name: 'Leite condensado', brand: 'Piracanjuba' });
    expect(food?.id).toMatch(/^label:/);
    expect(food?.per100).toMatchObject({ energy_kcal: 305, added_sugars_g: 45, calcium_mg: 300 });
    expect(food?.anvisaFlags).toEqual(['added_sugars']);
    expect(screen.getByTestId('food-detail')).toBeTruthy();
    expect(screen.getByText(new RegExp(`^Piracanjuba · ${t.diary.sources.label} · `))).toBeTruthy();
  });

  it('rótulo ilegível: pede outra foto ou o preenchimento à mão', async () => {
    analyzeReplies = [{ status: 200, body: labelResponse(ILLEGIBLE) }];
    await openScanner('label');
    await fireEvent.press(screen.getByTestId('scanner-shutter'));
    await settle();
    expect(screen.getByText(t.labelScan.illegibleTitle)).toBeTruthy();
    expect(screen.getByTestId('label-new-photo')).toBeTruthy();
    expect(listScans(db())[0]).toMatchObject({ mode: 'label', status: 'not_food' });
    await fireEvent.press(screen.getByTestId('label-manual'));
    expect(screen).toHavePathname('/diario/novo-alimento');
  });

  it('IA indisponível: mensagem do servidor, "Tentar de novo" e preenchimento à mão', async () => {
    analyzeReplies = [
      {
        status: 502,
        body: {
          error: {
            code: 'ai_not_configured',
            messagePt: t.scanner.errors.ai_not_configured,
          },
        },
      },
      { status: 200, body: labelResponse() },
    ];
    await openScanner('label');
    await fireEvent.press(screen.getByTestId('scanner-shutter'));
    await settle();
    expect(screen.getByText(t.scanner.errors.ai_not_configured)).toBeTruthy();
    expect(listScans(db())[0]).toMatchObject({ status: 'error', error: 'ai_not_configured' });
    await fireEvent.press(screen.getByTestId('label-retry'));
    await settle();
    expect(value('food-form-name')).toBe('Leite condensado');
  });
});
