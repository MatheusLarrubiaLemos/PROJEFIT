/**
 * Escalas dos gráficos (só geometria da tela, sem números de nutrição).
 */

/** Passo "redondo" (1, 2, 2,5 ou 5 × 10ⁿ) para cerca de `count` intervalos. */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

/** Marcas redondas que cobrem [min, max] (domínio vazio vira ±1). */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const lo = min === max ? min - 1 : Math.min(min, max);
  const hi = min === max ? max + 1 : Math.max(min, max);
  const step = niceStep(hi - lo, count);
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 1e6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/** Função linear de [d0, d1] para [r0, r1] (domínio vazio → meio da faixa). */
export function linearScale(
  [d0, d1]: readonly [number, number],
  [r0, r1]: readonly [number, number],
): (v: number) => number {
  if (d0 === d1) return () => (r0 + r1) / 2;
  return (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
}

/** Índice do ponto mais próximo de `x` (lista em ordem crescente de x). */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((value, i) => {
    if (Math.abs(value - x) < Math.abs((xs[best] ?? value) - x)) best = i;
  });
  return best;
}
