import { router, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';

import { useDb } from '@/db/db-context';

import {
  applyWeighReminder,
  getWeighReminder,
  loadNotifications,
  remindersSupported,
} from './weigh-reminder';

const REGISTER_URL = '/progresso/registrar';

/**
 * Notificações locais (só no celular):
 * - mostra o lembrete mesmo com o app aberto;
 * - tocar nele abre "Registrar peso" — também quando foi o toque que abriu o app (app fechado);
 * - ao abrir o app, reagenda o lembrete salvo (ex.: permissão devolvida), sem pedir permissão.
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
  }, [db]);

  useEffect(() => {
    if (!remindersSupported() || !navigationReady) return;
    const Notifications = loadNotifications();
    const open = (url: unknown) => {
      if (url === REGISTER_URL) router.push(REGISTER_URL);
    };
    // A resposta que abriu o app não chega ao listener (ele é criado depois). A navegação espera
    // o fim da primeira renderização: antes disso o roteador ainda não está disponível.
    const launch = Notifications.getLastNotificationResponse();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (launch) {
      Notifications.clearLastNotificationResponse();
      const url: unknown = launch.notification.request.content.data?.url;
      timer = setTimeout(() => open(url), 0);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification.request.content.data?.url),
    );
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [navigationReady]);

  return null;
}
