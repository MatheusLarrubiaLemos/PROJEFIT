/**
 * Fase 9 — fila de fotos para analisar depois: guardar quando a análise falha, ver no Hoje,
 * excluir e analisar de novo.
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { saveProfile } from '@/db/repositories/profile';
import { enqueueScan, listQueue } from '@/db/repositories/scan-queue';
import { addWeight } from '@/db/repositories/weights';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { useScanSession } from '@/features/scanner/session';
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

const db = () => mockDb as AppDb;
const today = todayIso();
const fetchMock = jest.fn(async () => {
  throw new TypeError('Network request failed');
});

beforeEach(async () => {
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  useToast.getState().hide();
  useScanSession.getState().reset();
  mockDb = await createTestDb();
  saveProfile(mockDb, {
    sex: 'male',
    birthDate: '1996-01-01',
    heightCm: 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: 75,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  addWeight(mockDb, { date: today, weightKg: 80 });
});

describe('Fase 9 — fila de fotos', () => {
  it('análise falhou: guarda a foto e o Hoje mostra a fila', async () => {
    useScanSession.setState({
      phase: 'error',
      attempt: 1,
      input: {
        mode: 'photo',
        image: { data: 'QUJD', mediaType: 'image/jpeg' },
        previewUri: 'file:///foto.jpg',
        width: 800,
        height: 600,
      },
      date: today,
      meal: 'dinner',
      error: { code: 'offline', message: t.scanner.clientErrors.offline },
    });
    await renderRouter('./src/app', { initialUrl: '/scanner/revisar' });
    await fireEvent.press(screen.getByTestId('review-queue'));
    expect(listQueue(db())).toMatchObject([
      { date: today, meal: 'dinner', imageBase64: 'QUJD', width: 800, height: 600 },
    ]);
    expect(screen).toHavePathname('/');
    expect(screen.getByText(t.scanner.queue.queued)).toBeTruthy();
    expect(screen.getByText(t.scanner.queue.banner(1))).toBeTruthy();
  });

  it('texto (Descrever) não oferece guardar', async () => {
    useScanSession.setState({
      phase: 'error',
      attempt: 1,
      input: { mode: 'text', text: 'arroz' },
      date: today,
      meal: 'lunch',
      error: { code: 'offline', message: t.scanner.clientErrors.offline },
    });
    await renderRouter('./src/app', { initialUrl: '/scanner/revisar' });
    expect(screen.queryByTestId('review-queue')).toBeNull();
  });

  it('pela fila: excluir e analisar agora (falhou: continua na fila)', async () => {
    const a = enqueueScan(db(), {
      date: today,
      meal: 'lunch',
      imageBase64: 'QUJD',
      width: 10,
      height: 10,
    });
    const b = enqueueScan(db(), {
      date: today,
      meal: 'dinner',
      imageBase64: 'REVG',
      width: 10,
      height: 10,
    });
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('queue-banner'));
    expect(screen).toHavePathname('/scanner/fila');
    expect(screen.getByLabelText(t.scanner.queue.photoA11y('Almoço', 'Hoje'))).toBeTruthy();

    await fireEvent.press(screen.getByTestId(`queue-delete-${a.id}`));
    expect(listQueue(db()).map((r) => r.id)).toEqual([b.id]);

    await fireEvent.press(screen.getByTestId(`queue-analyze-${b.id}`));
    expect(screen).toHavePathname('/scanner/revisar');
    await waitFor(() => expect(screen.getByTestId('review-error')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // sem internet de novo: a foto continua na fila, e "Analisar depois" não duplica
    expect(listQueue(db()).map((r) => r.id)).toEqual([b.id]);
    await fireEvent.press(screen.getByTestId('review-queue'));
    expect(listQueue(db()).map((r) => r.id)).toEqual([b.id]);
  });
});
