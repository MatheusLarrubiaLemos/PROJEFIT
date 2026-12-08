import { router, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';

import { MEALS, type Meal } from '@/core/meals';
import { useDb } from '@/db/db-context';

import {
  applyMealReminders,
  getMealReminders,
  hasMealReminders,
  MEAL_REMINDER_URL,
} from './meal-reminders';
import {
  applyWeighReminder,
  getWeighReminder,
  loadNotifications,
  remindersSupported,
} from './weigh-reminder';

const REGISTER_URL = '/progresso/registrar';

const isMeal = (value: string): value is Meal => (MEALS as readonly string[]).includes(value);

/**
 * Notificações locais (só no celular):
 * - mostra o lembrete mesmo com o app aberto;
 * - tocar no de pesagem abre "Registrar peso"; no de refeição, "Adicionar" naquela refeição —
 *   também quando foi o toque que abriu o app (app fechado);
 * - ao abrir o app, reagenda os lembretes salvos (ex.: permissão devolvida), sem pedir permissão.
 */
export function NotificationSetup() {
  const db = useDb();
  const navigationReady = Boolean(useRootNavigationState()?.key);

  useEffect(() => {
    if (!remindersSupported()) return;
    const Notifications = loadNotifications();
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const saved = getWeighReminder(db);
    if (saved.enabled) void applyWeighReminder(saved, { prompt: false }).catch(() => undefined);
    const meals = getMealReminders(db);
    if (hasMealReminders(meals)) {
      void applyMealReminders(meals, { prompt: false }).catch(() => undefined);
    }
  }, [db]);

  useEffect(() => {
    if (!remindersSupported() || !navigationReady) return;
    const Notifications = loadNotifications();
    const open = (data: Record<string, unknown> | undefined) => {
      const url = data?.url;
      if (url === REGISTER_URL) router.push(REGISTER_URL);
      // Lembrete de refeição: abre "Adicionar" já na refeição do aviso.
      const meal = data?.meal;
      if (url === MEAL_REMINDER_URL && typeof meal === 'string' && isMeal(meal)) {
        router.push({ pathname: MEAL_REMINDER_URL, params: { meal } });
      }
    };
    // A resposta que abriu o app não chega ao listener (ele é criado depois). A navegação espera
    // o fim da primeira renderização: antes disso o roteador ainda não está disponível.
    const launch = Notifications.getLastNotificationResponse();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (launch) {
      Notifications.clearLastNotificationResponse();
      const data = launch.notification.request.content.data;
      timer = setTimeout(() => open(data), 0);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification.request.content.data),
    );
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [navigationReady]);

  return null;
}
