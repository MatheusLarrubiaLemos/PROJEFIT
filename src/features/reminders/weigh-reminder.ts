/**
 * Lembrete semanal de pesagem (§8.8, Fase 5): notificação LOCAL (funciona no Expo Go e sem
 * internet). O `expo-notifications` só é carregado no celular, quando usado: na web, partes dele
 * não existem.
 */
import { Platform } from 'react-native';

import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

export interface WeighReminder {
  enabled: boolean;
  /** 1 = domingo … 7 = sábado (como o gatilho semanal do expo-notifications). */
  weekday: number;
  /** 'HH:MM' */
  time: string;
}

export const DEFAULT_WEIGH_REMINDER: WeighReminder = { enabled: false, weekday: 2, time: '08:00' };

const SETTING_KEY = 'weighReminder';
const NOTIFICATION_ID = 'weigh-reminder';

export function getWeighReminder(db: AppDb): WeighReminder {
  return { ...DEFAULT_WEIGH_REMINDER, ...getSetting<Partial<WeighReminder>>(db, SETTING_KEY) };
}

export function saveWeighReminder(db: AppDb, reminder: WeighReminder): void {
  setSetting(db, SETTING_KEY, reminder);
}

export const remindersSupported = (): boolean => Platform.OS !== 'web';

type NotificationsModule = typeof import('expo-notifications');

/** Carrega o `expo-notifications` sob demanda (só chamado quando `remindersSupported()`). */
export function loadNotifications(): NotificationsModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as NotificationsModule;
}

export type ReminderResult = 'scheduled' | 'disabled' | 'denied' | 'unsupported';

/** Canal do Android para os lembretes (pesagem e refeições). */
export const CHANNEL_ID = 'lembretes';

/**
 * Cria o canal (Android) e confere a permissão; pede, se `prompt`. No Android 13+, o pedido de
 * permissão só aparece depois de existir um canal.
 */
export async function ensureNotificationPermission(prompt: boolean): Promise<boolean> {
  const Notifications = loadNotifications();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t.reminders.title,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let { granted } = await Notifications.getPermissionsAsync();
  if (!granted && prompt) granted = (await Notifications.requestPermissionsAsync()).granted;
  return granted;
}

/**
 * Agenda (ou cancela) o lembrete conforme a configuração. Pede permissão quando precisa, a menos
 * que `prompt` seja `false` (ao abrir o app, só reagenda se a permissão já existe).
 */
export async function applyWeighReminder(
  reminder: WeighReminder,
  { prompt = true }: { prompt?: boolean } = {},
): Promise<ReminderResult> {
  if (!remindersSupported()) return 'unsupported';
  const Notifications = loadNotifications();
  await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_ID).catch(() => undefined);
  if (!reminder.enabled) return 'disabled';
  if (!(await ensureNotificationPermission(prompt))) return 'denied';
  const [hour = 8, minute = 0] = reminder.time.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    identifier: NOTIFICATION_ID,
    content: {
      title: t.reminders.notificationTitle,
      body: t.reminders.notificationBody,
      data: { url: '/progresso/registrar' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: reminder.weekday,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
  return 'scheduled';
}
