/**
 * Fase 6 — Scanner pelo app real (expo-router/testing-library) sobre um banco sql.js. Câmera,
 * galeria, manipulador de imagem e o servidor são simulados; a resposta segue o contrato do §7.2,
 * com os valores da TACO (arroz tipo 1 cozido, 3: 128 kcal/100 g).
 */
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood } from '@/db/repositories/foods';
import { listLogByDate } from '@/db/repositories/log';
import { listScans } from '@/db/repositories/scans';
import { saveProfile, updateProfile } from '@/db/repositories/profile';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { useScanSession } from '@/features/scanner/session';
import type { AnalyzeResponse } from '@/server/contract';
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

const mockPermission = { granted: true, canAskAgain: true };
jest.mock('expo-camera', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  /* eslint-enable @typescript-eslint/no-require-imports */
  // React 19: `ref` chega como prop comum.
  function MockCameraView({
    ref,
    onCameraReady,
  }: {
    ref?: React.Ref<unknown>;
    onCameraReady?: () => void;
  }) {
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => ({ uri: 'file:///camera.jpg', width: 4032, height: 3024 }),
    }));
    React.useEffect(() => onCameraReady?.(), [onCameraReady]);
    return <View testID="camera-view" />;
  }
  return {
    CameraView: MockCameraView,
    useCameraPermissions: () => [mockPermission, jest.fn(async () => mockPermission)],
  };
});

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///galeria.jpg', width: 3000, height: 4000 }],
  })),
}));

jest.mock('expo-image-manipulator', () => {
  const image = {
    width: 1280,
    height: 960,
    saveAsync: async () => ({
      uri: 'file:///cache/preparada.jpg',
      width: 1280,
      height: 960,
      base64: '/9j/4AAQSkZJRgABAQAAAQABAAD',
    }),
  };
  const context = { resize: () => context, renderAsync: async () => image };
  return { ImageManipulator: { manipulate: () => context }, SaveFormat: { JPEG: 'jpeg' } };
});

const db = () => mockDb as AppDb;
const today = todayIso();
const RICE_PER100 = { energy_kcal: 128, protein_g: 2.5, carbs_g: 28.1, fat_g: 0.2, fiber_g: 1.6 };
const AI_PER100 = { energy_kcal: 34, protein_g: 0, carbs_g: 8.7, fat_g: 0, fiber_g: 0 };

function analysis(over: Partial<AnalyzeResponse> = {}): AnalyzeResponse {
  return {
    scanId: 'scan-1',
    isFood: true,
    suggestedMeal: 'lunch',
    notes: ['Considerei o arroz sem óleo.'],
    model: 'claude-sonnet-5-5',
    promptVersion: 'teste',
    latencyMs: 4200,
    usage: { inputTokens: 3000, outputTokens: 800, costUsd: 0.014 },
    items: [
      {
        id: 'item-arroz',
        namePt: 'Arroz branco cozido',
        nameEn: 'rice, white, cooked',
        amount: 150,
        unit: 'g',
        portionDescription: '4 colheres de sopa',
        confidence: 'alta',
        preparation: 'cozido',
        match: { source: 'taco', foodId: 'taco:3', name: 'Arroz, tipo 1, cozido', score: 0.9 },
        alternatives: [
          {
            source: 'ai',
            foodId: 'ai:arroz',
            name: 'Arroz branco cozido',
            score: 0,
            per100: RICE_PER100,
          },
        ],
        per100: RICE_PER100,
        nutrients: { energy_kcal: 192 },
      },
      {
        id: 'item-bebida',
        namePt: 'Bebida da casa',
        nameEn: 'house drink',
        amount: 200,
        unit: 'ml',
        portionDescription: '1 copo',
        confidence: 'baixa',
        preparation: 'outro',
        match: { source: 'ai', foodId: 'ai:bebida', name: 'Bebida da casa', score: 0 },
        alternatives: [],
        per100: AI_PER100,
        nutrients: { energy_kcal: 68 },
      },
    ],
    ...over,
  };
}

/** Respostas do servidor, na ordem; guarda os corpos enviados. */
let replies: { status: number; body: unknown }[] = [];
let sentBodies: Record<string, unknown>[] = [];
const fetchMock = jest.fn(async (_url: string, init?: { body?: string }) => {
  sentBodies.push(JSON.parse(init?.body ?? '{}') as Record<string, unknown>);
  const reply = replies.shift() ?? { status: 500, body: {} };
  return {
    ok: reply.status >= 200 && reply.status < 300,
    status: reply.status,
    headers: { get: () => null },
    json: async () => reply.body,
  };
});

beforeEach(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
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
  mockPermission.granted = true;
  mockPermission.canAskAgain = true;
  replies = [];
  sentBodies = [];
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  useToast.getState().hide();
  useScanSession.getState().reset();
});

async function settle() {
  await act(async () => {
    jest.runOnlyPendingTimers();
    await flushMicrotasks();
  });
}

/** Só as promessas pendentes — sem adiantar relógio (o aviso some após 6 s). */
async function flushMicrotasks() {
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

const flush = () => act(flushMicrotasks);

const text = (testID: string) => {
  const children = screen.getByTestId(testID).props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children);
};

async function shootDish() {
  await renderRouter('./src/app', { initialUrl: `/scanner?date=${today}&meal=lunch` });
  await settle();
  await fireEvent.press(screen.getByTestId('scanner-shutter'));
  // Sem adiantar o relógio: o aviso do modo automático some após 6 s.
  await flush();
}

describe('Fase 6 — foto do prato até o diário (§7.1, §7.7)', () => {
  it('foto → Revisar preenchida → ajustar → Salvar: diário, alimento e custo registrados', async () => {
    replies = [{ status: 200, body: analysis() }];
    await shootDish();
    expect(screen).toHavePathname('/scanner/revisar');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentBodies[0]).toMatchObject({
      mode: 'photo',
      image: { mediaType: 'image/jpeg', data: '/9j/4AAQSkZJRgABAQAAAQABAAD' },
    });

    // 150 g × 128 kcal/100 g = 192 kcal; P 3,75 → "4"; C 42,15 → "42"; G 0,3 → "0"
    expect(text('review-kcal-item-arroz')).toBe('192 kcal · P 4 · C 42 · G 0');
    expect(screen.getByText(t.scanner.confidence.alta)).toBeTruthy();
    expect(screen.getByText('Considerei o arroz sem óleo.')).toBeTruthy();
    // custo e tokens registrados assim que a análise volta
    expect(listScans(db())[0]).toMatchObject({ id: 'scan-1', costUsd: 0.014, status: 'ok' });

    await fireEvent.press(screen.getByTestId('review-plus-item-arroz'));
    // 160 g → 204,8 kcal
    expect(text('review-kcal-item-arroz')).toBe('205 kcal · P 4 · C 45 · G 0');
    await fireEvent.press(screen.getByTestId('review-mult-0.5-item-arroz'));
    // ½ × 150 g = 75 g → 96 kcal
    expect(text('review-kcal-item-arroz')).toBe('96 kcal · P 2 · C 21 · G 0');
    await fireEvent.changeText(screen.getByTestId('review-amount-item-bebida'), '300');
    await fireEvent(screen.getByTestId('review-amount-item-bebida'), 'blur');
    // 300 mL × 34 kcal/100 = 102 kcal
    expect(text('review-kcal-item-bebida')).toBe('102 kcal · P 0 · C 26 · G 0');

    await fireEvent.press(screen.getByTestId('review-save'));
    expect(screen).toHavePathname('/');
    expect(screen.getByTestId('toast')).toBeTruthy();
    expect(screen.getByText(t.scanner.saved(2, t.diary.meals.lunch))).toBeTruthy();

    const log = listLogByDate(db(), today);
    expect(log.map((e) => [e.name, e.amount, e.meal, e.scanId])).toEqual([
      ['Arroz, tipo 1, cozido', 75, 'lunch', 'scan-1'],
      ['Bebida da casa', 300, 'lunch', 'scan-1'],
    ]);
    expect(log[0].nutrients.energy_kcal).toBeCloseTo(96, 9);
    expect(log[1].nutrients.energy_kcal).toBeCloseTo(102, 9);
    expect(getFood(db(), 'ai:bebida')).toMatchObject({ source: 'ai', basis: 'ml' });
  });

  it('trocar o alimento casado pela alternativa e remover um item', async () => {
    replies = [{ status: 200, body: analysis() }];
    await shootDish();
    await fireEvent.press(screen.getByTestId('review-match-item-arroz'));
    await fireEvent.press(screen.getByTestId('choice-ai:arroz'));
    const match = within(screen.getByTestId('review-match-item-arroz'));
    expect(match.getByText(t.diary.sources.ai)).toBeTruthy();
    expect(match.getByText('Arroz branco cozido')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-remove-item-bebida'));
    expect(screen.queryByTestId('review-item-item-bebida')).toBeNull();
    await fireEvent.press(screen.getByTestId('review-save'));
    const [entry] = listLogByDate(db(), today);
    expect(entry).toMatchObject({ foodId: 'ai:arroz', source: 'ai', name: 'Arroz branco cozido' });
  });

  it('"Adicionar item" abre a busca e o alimento escolhido entra na revisão', async () => {
    replies = [{ status: 200, body: analysis() }];
    await shootDish();
    await fireEvent.press(screen.getByTestId('review-add-item'));
    expect(screen).toHavePathname('/diario/buscar');
    await fireEvent.changeText(screen.getByTestId('search-input'), 'pão francês');
    await waitFor(() => expect(screen.getByTestId('food-taco:53')).toBeTruthy(), {
      timeout: 5000,
    });
    await fireEvent.press(screen.getByTestId('food-taco:53'));
    expect(screen).toHavePathname('/scanner/revisar');
    expect(screen.getAllByText('Pão, trigo, francês').length).toBeGreaterThan(0);
  });

  it('sem comida na foto: aviso e caminhos para outra foto ou busca', async () => {
    replies = [{ status: 200, body: analysis({ isFood: false, items: [], notes: [] }) }];
    await shootDish();
    expect(screen.getByText(t.scanner.notFoodTitle)).toBeTruthy();
    expect(screen.getByTestId('review-new-photo')).toBeTruthy();
    expect(listScans(db())[0]).toMatchObject({ status: 'not_food' });
  });

  it('erro do servidor (504): mensagem e "Tentar de novo" refaz a análise', async () => {
    replies = [
      { status: 504, body: { error: { code: 'timeout', messagePt: t.scanner.errors.timeout } } },
      { status: 200, body: analysis() },
    ];
    await shootDish();
    expect(screen.getByText(t.scanner.errors.timeout)).toBeTruthy();
    expect(listScans(db())[0]).toMatchObject({ status: 'error', error: 'timeout' });
    await fireEvent.press(screen.getByTestId('review-retry'));
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('review-item-item-arroz')).toBeTruthy();
  });

  it('modo automático: salva direto e "Desfazer" tira os itens do diário', async () => {
    updateProfile(db(), { autoLogScans: true });
    replies = [{ status: 200, body: analysis() }];
    await shootDish();
    await flush();
    expect(screen).toHavePathname('/');
    expect(listLogByDate(db(), today)).toHaveLength(2);
    expect(screen.getByText(t.scanner.saved(2, t.diary.meals.lunch))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(listLogByDate(db(), today)).toEqual([]);
  });

  it('modo automático: "Revisar" desfaz e reabre a revisão sem salvar de novo', async () => {
    updateProfile(db(), { autoLogScans: true });
    replies = [{ status: 200, body: analysis() }];
    await shootDish();
    await flush();
    await fireEvent.press(screen.getByTestId('toast-action-1'));
    await settle();
    expect(screen).toHavePathname('/scanner/revisar');
    expect(listLogByDate(db(), today)).toEqual([]);
    await fireEvent.press(screen.getByTestId('review-save'));
    expect(listLogByDate(db(), today)).toHaveLength(2);
  });

  it('foto da galeria também vai para a análise', async () => {
    replies = [{ status: 200, body: analysis() }];
    await renderRouter('./src/app', { initialUrl: `/scanner?date=${today}&meal=lunch` });
    await settle();
    await fireEvent.press(screen.getByTestId('scanner-gallery'));
    await settle();
    expect(screen).toHavePathname('/scanner/revisar');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Fase 6 — câmera e texto', () => {
  it('sem permissão definitiva: botão para as configurações; galeria e texto seguem', async () => {
    mockPermission.granted = false;
    mockPermission.canAskAgain = false;
    await renderRouter('./src/app', { initialUrl: '/scanner' });
    await settle();
    expect(screen.getByTestId('scanner-settings')).toBeTruthy();
    expect(screen.queryByTestId('camera-view')).toBeNull();
    expect(screen.getByTestId('scanner-gallery')).toBeTruthy();
  });

  it('abas: código de barras sem obturador ("Digitar"); rótulo com obturador e "À mão"', async () => {
    await renderRouter('./src/app', { initialUrl: '/scanner' });
    await settle();
    expect(screen.getByText(t.scanner.hint)).toBeTruthy();
    await fireEvent.press(screen.getByText(t.scanner.modes.barcode));
    expect(screen.getByText(t.barcode.hint)).toBeTruthy();
    expect(screen.queryByTestId('scanner-shutter')).toBeNull();
    expect(screen.getByTestId('scanner-type-code')).toBeTruthy();
    await fireEvent.press(screen.getByText(t.scanner.modes.label));
    expect(screen.getByText(t.labelScan.hint)).toBeTruthy();
    expect(screen.getByTestId('scanner-shutter')).toBeTruthy();
    expect(screen.getByTestId('scanner-manual')).toBeTruthy();
  });

  it('Descrever: pede o texto, envia no modo texto e mostra a revisão', async () => {
    replies = [{ status: 200, body: analysis() }];
    await renderRouter('./src/app', {
      initialUrl: `/scanner/descrever?date=${today}&meal=dinner`,
    });
    await fireEvent.press(screen.getByTestId('describe-submit'));
    expect(screen.getByText(t.scanner.describeEmpty)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('describe-input'), 'jantei arroz e um suco');
    expect(screen.getByText('22/500')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('describe-submit'));
    await settle();
    expect(screen).toHavePathname('/scanner/revisar');
    expect(sentBodies[0]).toMatchObject({ mode: 'text', text: 'jantei arroz e um suco' });
    expect(screen.getByTestId('meal-chip-dinner').props.accessibilityState).toMatchObject({
      checked: true,
    });
  });

  it('texto sem comida: "Editar descrição" volta ao texto enviado (sem "Tirar outra foto")', async () => {
    replies = [{ status: 200, body: analysis({ isFood: false, items: [], notes: [] }) }];
    await renderRouter('./src/app', {
      initialUrl: `/scanner/descrever?date=${today}&meal=dinner`,
    });
    await fireEvent.changeText(screen.getByTestId('describe-input'), 'um teclado sem fio');
    await fireEvent.press(screen.getByTestId('describe-submit'));
    await flush();
    expect(screen.getByText(t.scanner.notFoodTitle)).toBeTruthy();
    expect(screen.queryByTestId('review-new-photo')).toBeNull();
    await fireEvent.press(screen.getByTestId('review-edit-text'));
    expect(screen).toHavePathname('/scanner/descrever');
    expect(screen.getByTestId('describe-input').props.value).toBe('um teclado sem fio');
  });
});
