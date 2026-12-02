import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { createTestDb } from '@/db/testing/test-db';

import {
  applyWeighReminder,
  DEFAULT_WEIGH_REMINDER,
  getWeighReminder,
  saveWeighReminder,
} from '../weigh-reminder';

const mocked = jest.mocked(Notifications);

beforeEach(() => jest.clearAllMocks());

describe('lembrete semanal de pesagem', () => {
  it('ligado: agenda uma notificação semanal no dia e horário escolhidos', async () => {
    const result = await applyWeighReminder({ enabled: true, weekday: 2, time: '07:30' });
    expect(result).toBe('scheduled');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('weigh-reminder');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'weigh-reminder',
        trigger: expect.objectContaining({ type: 'weekly', weekday: 2, hour: 7, minute: 30 }),
      }),
    );
  });

  it('desligado: só cancela', async () => {
    expect(await applyWeighReminder({ ...DEFAULT_WEIGH_REMINDER, enabled: false })).toBe(
      'disabled',
    );
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('sem permissão: não agenda', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    mocked.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    expect(await applyWeighReminder({ ...DEFAULT_WEIGH_REMINDER, enabled: true })).toBe('denied');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('ao abrir o app (sem pedir permissão): sem permissão, não agenda nem pergunta', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    expect(
      await applyWeighReminder({ ...DEFAULT_WEIGH_REMINDER, enabled: true }, { prompt: false }),
    ).toBe('denied');
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('na web: não há lembretes', async () => {
    const restore = jest.replaceProperty(Platform, 'OS', 'web');
    try {
      expect(await applyWeighReminder({ ...DEFAULT_WEIGH_REMINDER, enabled: true })).toBe(
        'unsupported',
      );
    } finally {
      restore.restore();
    }
  });

  it('configuração guardada no banco, com o padrão segunda às 8h', async () => {
    const db = await createTestDb();
    expect(getWeighReminder(db)).toEqual(DEFAULT_WEIGH_REMINDER);
    saveWeighReminder(db, { enabled: true, weekday: 6, time: '20:00' });
    expect(getWeighReminder(db)).toEqual({ enabled: true, weekday: 6, time: '20:00' });
  });
});
