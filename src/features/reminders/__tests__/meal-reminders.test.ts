import * as Notifications from 'expo-notifications';

import { setSetting } from '@/db/repositories/settings';
import { createTestDb } from '@/db/testing/test-db';

import {
  applyMealReminders,
  DEFAULT_MEAL_REMINDERS,
  getMealReminders,
  hasMealReminders,
  saveMealReminders,
} from '../meal-reminders';

const mocked = jest.mocked(Notifications);

beforeEach(() => jest.clearAllMocks());

describe('lembretes de refeição', () => {
  it('agenda um aviso diário só para as refeições ligadas', async () => {
    const result = await applyMealReminders({
      ...DEFAULT_MEAL_REMINDERS,
      lunch: '12:30',
      dinner: '19:00',
    });
    expect(result).toBe('scheduled');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(4);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'meal-reminder-lunch',
        content: expect.objectContaining({
          title: 'Hora de registrar: Almoço',
          data: { url: '/diario/adicionar', meal: 'lunch' },
        }),
        trigger: expect.objectContaining({ type: 'daily', hour: 12, minute: 30 }),
      }),
    );
  });

  it('todas desligadas: só cancela; sem permissão: não agenda', async () => {
    expect(await applyMealReminders(DEFAULT_MEAL_REMINDERS)).toBe('disabled');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    expect(
      await applyMealReminders(
        { ...DEFAULT_MEAL_REMINDERS, breakfast: '07:00' },
        { prompt: false },
      ),
    ).toBe('denied');
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('falha no meio: cancela o que já tinha agendado', async () => {
    mocked.scheduleNotificationAsync
      .mockResolvedValueOnce('ok' as never)
      .mockRejectedValueOnce(new Error('falhou'));
    await expect(
      applyMealReminders({ ...DEFAULT_MEAL_REMINDERS, breakfast: '07:00', dinner: '19:00' }),
    ).rejects.toThrow('falhou');
    // 4 cancelamentos antes + 4 depois da falha
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(8);
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenLastCalledWith('meal-reminder-snack');
  });

  it('grava e lê; ignora valores estranhos', async () => {
    const db = await createTestDb();
    expect(getMealReminders(db)).toEqual(DEFAULT_MEAL_REMINDERS);
    expect(hasMealReminders(getMealReminders(db))).toBe(false);
    saveMealReminders(db, { ...DEFAULT_MEAL_REMINDERS, snack: '16:00' });
    expect(getMealReminders(db).snack).toBe('16:00');
    setSetting(db, 'mealReminders', { lunch: 12, dinner: 'tarde', breakfast: '08:00' });
    expect(getMealReminders(db)).toEqual({ ...DEFAULT_MEAL_REMINDERS, breakfast: '08:00' });
  });
});
