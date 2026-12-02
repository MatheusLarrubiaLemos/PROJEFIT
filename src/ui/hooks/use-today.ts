import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayIso } from '@/core/dates';
import type { IsoDate } from '@/core/types';

/** Milissegundos até o primeiro segundo do próximo dia (hora local). */
function msUntilTomorrow(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return next.getTime() - now.getTime();
}

/**
 * Data de hoje (local) para telas que ficam abertas: muda à meia-noite e quando o app volta ao
 * primeiro plano (o celular pode ter dormido na virada). Metas dependem dela (idade → faixa).
 */
export function useToday(): IsoDate {
  const [today, setToday] = useState(todayIso);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      setToday(todayIso());
      timer = setTimeout(tick, msUntilTomorrow());
    };
    timer = setTimeout(tick, msUntilTomorrow());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(todayIso());
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return today;
}
