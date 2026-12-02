import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import type { ColorScheme } from '@/ui/theme';

const subscribeNoop = () => () => {};

/** true só no cliente, depois da hidratação (no servidor e na hidratação, false). */
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

/**
 * Na web o HTML é renderizado no servidor (web.output = "server"), onde não há preferência de tema.
 * Usamos 'light' até a hidratação e só então o valor real, evitando divergência de hidratação.
 */
export function useColorScheme(): ColorScheme {
  const hydrated = useIsHydrated();
  const scheme = useRNColorScheme();
  if (!hydrated) return 'light';
  return scheme === 'dark' ? 'dark' : 'light';
}
