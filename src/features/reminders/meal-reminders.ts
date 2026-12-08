/**
 * Lembretes de refeição (Fase 9): um aviso diário por refeição, no horário escolhido, para
 * registrar o que comeu. Notificações locais, como o lembrete de pesagem.
 */
import { MEALS, type Meal } from '@/core/meals';
import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

import {
  CHANNEL_ID,
  ensureNotificationPermission,
  loadNotifications,
  remindersSupported,
  type ReminderResult,
} from './weigh-reminder';

/** Horário ('HH:MM') de cada refeição; `null` = sem lembrete para ela. */
export type MealReminders = Record<Meal, string | null>;

/** Horários oferecidos para cada refeição. */
export const MEAL_REMINDER_TIMES: Record<Meal, readonly string[]> = {
  breakfast: ['07:00', '08:00', '09:00'],
  lunch: ['12:00', '12:30', '13:00'],
  snack: ['16:00', '17:00'],
  dinner: ['19:00', '19:30', '20:00'],
};

export const DEFAULT_MEAL_REMINDERS: MealReminders = {
  breakfast: null,
  lunch: null,
  snack: null,
  dinner: null,
};

const SETTING_KEY = 'mealReminders';
const notificationId = (meal: Meal) => `meal-reminder-${meal}`;

/** Endereço aberto ao tocar no lembrete (com a refeição). */
export const MEAL_REMINDER_URL = '/diario/adicionar';

export function getMealReminders(db: AppDb): MealReminders {
  const saved = getSetting<Partial<MealReminders>>(db, SETTING_KEY) ?? {};
  const out = { ...DEFAULT_MEAL_REMINDERS };
  for (const meal of MEALS) {
    const time = saved[meal];
    if (typeof time === 'string' && /^\d{2}:\d{2}$/.test(time)) out[meal] = time;
  }
  return out;
}

export function saveMealReminders(db: AppDb, reminders: MealReminders): void {
  setSetting(db, SETTING_KEY, reminders);
}

export const hasMealReminders = (r: MealReminders) => MEALS.some((m) => r[m] !== null);

/** Agenda os avisos diários ligados e cancela os outros. */
export async function applyMealReminders(
  reminders: MealReminders,
  { prompt = true }: { prompt?: boolean } = {},
): Promise<ReminderResult> {
  if (!remindersSupported()) return 'unsupported';
  const Notifications = loadNotifications();
  const cancelAll = async () => {
    for (const meal of MEALS) {
      await Notifications.cancelScheduledNotificationAsync(notificationId(meal)).catch(
        () => undefined,
      );
    }
  };
  await cancelAll();
  if (!hasMealReminders(reminders)) return 'disabled';
  if (!(await ensureNotificationPermission(prompt))) return 'denied';
  try {
    await scheduleAll(Notifications, reminders);
  } catch (error) {
    // Nada pela metade: se um falhar, nenhum fica agendado (a tela volta tudo para desligado).
    await cancelAll();
    throw error;
  }
  return 'scheduled';
}

async function scheduleAll(
  Notifications: ReturnType<typeof loadNotifications>,
  reminders: MealReminders,
): Promise<void> {
  for (const meal of MEALS) {
    const time = reminders[meal];
    if (time === null) continue;
    const [hour = 12, minute = 0] = time.split(':').map(Number);
    const name = t.diary.meals[meal];
    await Notifications.scheduleNotificationAsync({
      identifier: notificationId(meal),
      content: {
        title: t.reminders.mealNotificationTitle(name),
        body: t.reminders.mealNotificationBody,
        data: { url: MEAL_REMINDER_URL, meal },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: CHANNEL_ID,
      },
    });
  }
}
