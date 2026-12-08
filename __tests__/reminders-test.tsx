/**
 * Fase 5 — lembrete semanal de pesagem pela interface (expo-notifications simulado no Jest).
 */
import * as Notifications from 'expo-notifications';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { DEFAULT_MEAL_REMINDERS, getMealReminders } from '@/features/reminders/meal-reminders';
import { getWeighReminder } from '@/features/reminders/weigh-reminder';
import { t } from '@/i18n';

let mockDb: AppDb | null = null;
jest.mock('@/db/database-provider', () => ({
  DatabaseProvider: ({ children }: PropsWithChildren) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DbContext } = require('@/db/db-context');
    return <DbContext.Provider value={mockDb}>{children}</DbContext.Provider>;
  },
}));

const mocked = jest.mocked(Notifications);

/**
 * O `renderRouter` liga relógios falsos: avança os temporizadores pendentes e deixa as promessas
 * (permissão, agendamento) terminarem.
 */
async function settle() {
  await act(async () => {
    jest.runOnlyPendingTimers();
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = await createTestDb();
  saveProfile(mockDb, {
    sex: 'female',
    birthDate: '1981-01-01',
    heightCm: 165,
    activityLevel: 'inactive',
    goal: 'maintain',
    targetWeightKg: null,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  addWeight(mockDb, { date: '2026-12-01', weightKg: 70 });
});

describe('lembrete semanal de pesagem', () => {
  it('ligar e desligar rápido termina com o lembrete cancelado (nada fica agendado)', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent(screen.getByTestId('weigh-reminder-switch'), 'valueChange', true);
    await fireEvent(screen.getByTestId('weigh-reminder-switch'), 'valueChange', false);
    await settle();
    expect(getWeighReminder(mockDb as AppDb).enabled).toBe(false);
    const lastSchedule = Math.max(...mocked.scheduleNotificationAsync.mock.invocationCallOrder, 0);
    const lastCancel = Math.max(
      ...mocked.cancelScheduledNotificationAsync.mock.invocationCallOrder,
    );
    expect(lastCancel).toBeGreaterThan(lastSchedule);
  });

  it('ligado: escolher o dia agenda para aquele dia', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent(screen.getByTestId('weigh-reminder-switch'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('reminder-day-6'));
    await settle();
    expect(getWeighReminder(mockDb as AppDb)).toMatchObject({ enabled: true, weekday: 6 });
    expect(mocked.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ weekday: 6 }) }),
    );
    expect(screen.getByTestId('reminder-status')).toBeTruthy();
  });

  it('tocar na notificação com o app fechado abre "Registrar peso"', async () => {
    mocked.getLastNotificationResponse.mockReturnValueOnce({
      notification: { request: { content: { data: { url: '/progresso/registrar' } } } },
    } as never);
    await renderRouter('./src/app', { initialUrl: '/' });
    await settle();
    expect(screen).toHavePathname('/progresso/registrar');
    expect(mocked.clearLastNotificationResponse).toHaveBeenCalled();
  });
});

describe('lembretes de refeição', () => {
  it('escolher o horário agenda o aviso; sem permissão, volta tudo para desligado', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('meal-reminder-lunch-12:30'));
    await settle();
    expect(getMealReminders(mockDb as AppDb).lunch).toBe('12:30');
    expect(mocked.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ identifier: 'meal-reminder-lunch' }),
    );
    expect(screen.getByText(t.reminders.mealScheduled)).toBeTruthy();

    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    mocked.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    await fireEvent.press(screen.getByTestId('meal-reminder-dinner-19:00'));
    await settle();
    expect(getMealReminders(mockDb as AppDb)).toEqual(DEFAULT_MEAL_REMINDERS);
    expect(screen.getByText(t.reminders.denied)).toBeTruthy();
  });
});
