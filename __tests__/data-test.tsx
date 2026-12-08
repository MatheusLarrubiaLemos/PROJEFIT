/**
 * Fase 9 — Seus dados (§8.8): exportar CSV, backup, restaurar e apagar tudo, pelo Perfil.
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { todayIso } from '@/core/dates';
import { addLogEntry, listLogByDate } from '@/db/repositories/log';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { addWeight, listWeights } from '@/db/repositories/weights';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { createBackup } from '@/features/data/backup';
import { pickTextFile, shareTextFile } from '@/features/data/files';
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
jest.mock('@/features/data/files', () => ({
  shareTextFile: jest.fn(async () => 'shared'),
  pickTextFile: jest.fn(async () => null),
}));

const share = jest.mocked(shareTextFile);
const pick = jest.mocked(pickTextFile);
const db = () => mockDb as AppDb;
const today = todayIso();
const d = t.data;

beforeEach(async () => {
  share.mockClear();
  useToast.getState().hide();
  pick.mockReset();
  mockDb = await createTestDb();
  seedTaco(mockDb);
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

describe('Fase 9 — Seus dados', () => {
  it('exporta diário (vazio avisa), pesagens e backup', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('data-export-diary'));
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText(d.nothingToExport)).toBeTruthy();

    addLogEntry(db(), {
      date: today,
      meal: 'lunch',
      foodId: null,
      name: 'Almoço',
      brand: null,
      amount: 1,
      unit: 'g',
      servingLabel: null,
      nutrients: { energy_kcal: 500 },
      source: 'quick',
      confidence: null,
      scanId: null,
    });
    await fireEvent.press(screen.getByTestId('data-export-diary'));
    expect(share).toHaveBeenLastCalledWith(
      `projefit-diario-${today}.csv`,
      'text/csv',
      expect.stringContaining(`${today};Almoço;Almoço;`),
    );
    await fireEvent.press(screen.getByTestId('data-export-weights'));
    expect(share).toHaveBeenLastCalledWith(
      `projefit-pesagens-${today}.csv`,
      'text/csv',
      expect.stringContaining(`${today};80;`),
    );
    await fireEvent.press(screen.getByTestId('data-backup'));
    const [name, mime, json] = share.mock.lastCall ?? [];
    expect([name, mime]).toEqual([`projefit-backup-${today}.json`, 'application/json']);
    expect(JSON.parse(json ?? '').data.log).toHaveLength(1);
  });

  it('compartilhar indisponível vira aviso', async () => {
    share.mockResolvedValueOnce('unavailable');
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('data-export-weights'));
    expect(screen.getByText(d.shareUnavailable)).toBeTruthy();
  });

  it('restaura um backup depois de confirmar; arquivo inválido não mexe em nada', async () => {
    const backup = createBackup(db(), '2026-12-01T12:00:00.000Z');
    addWeight(db(), { date: '2026-12-02', weightKg: 79 });
    await renderRouter('./src/app', { initialUrl: '/perfil' });

    pick.mockResolvedValueOnce('não é json');
    await fireEvent.press(screen.getByTestId('data-restore'));
    await waitFor(() => expect(screen.getByText(d.restoreInvalidJson)).toBeTruthy());

    pick.mockResolvedValueOnce(JSON.stringify(backup));
    await fireEvent.press(screen.getByTestId('data-restore'));
    await waitFor(() => expect(screen.getByTestId('data-confirm')).toBeTruthy());
    expect(
      screen.getByText(d.restoreSummary('terça-feira, 1 de dezembro de 2026', 0, 1)),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('data-confirm-cancel'));
    expect(listWeights(db())).toHaveLength(2);

    pick.mockResolvedValueOnce(JSON.stringify(backup));
    await fireEvent.press(screen.getByTestId('data-restore'));
    await waitFor(() => expect(screen.getByTestId('data-confirm-yes')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('data-confirm-yes'));
    expect(listWeights(db())).toHaveLength(1);
    expect(screen.getByText(d.restored)).toBeTruthy();
  });

  it('apagar tudo pede confirmação e volta ao onboarding', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('data-delete'));
    expect(screen.getByText(d.deleteConfirmText)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('data-confirm-yes'));
    expect(getProfile(db())).toBeUndefined();
    expect(listLogByDate(db(), today)).toEqual([]);
    await waitFor(() => expect(screen.getByText('Começar')).toBeTruthy());
  });
});
