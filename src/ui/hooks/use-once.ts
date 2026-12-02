import { useRef } from 'react';

/**
 * Executa a ação só na primeira vez (botões que gravam e saem da tela): um toque duplo antes da
 * navegação terminar não grava em dobro.
 */
export function useOnce(): <A extends unknown[]>(
  action: (...args: A) => void,
) => (...args: A) => void {
  const done = useRef(false);
  return (action) =>
    (...args) => {
      if (done.current) return;
      done.current = true;
      action(...args);
    };
}
