/**
 * Limite de pedidos por aparelho e por IP (PLANO §7.10), em memória: vale por instância do
 * servidor, então é uma barreira "best-effort". A proteção real de custo é o limite de gastos
 * mensal no console da Anthropic.
 */
export interface RateRule {
  limit: number;
  windowMs: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Uso normal fica bem abaixo: umas poucas fotos por refeição (D-082). */
export const DEVICE_RULES: readonly RateRule[] = [
  { limit: 10, windowMs: MINUTE },
  { limit: 150, windowMs: DAY },
];
/** Vários aparelhos podem dividir o mesmo IP (casa, operadora). */
export const IP_RULES: readonly RateRule[] = [
  { limit: 30, windowMs: MINUTE },
  { limit: 500, windowMs: DAY },
];

export interface RateKey {
  key: string;
  rules: readonly RateRule[];
}

export type RateDecision = { ok: true } | { ok: false; retryAfterSec: number };

export interface RateLimiter {
  /** Confere todas as chaves; só registra o pedido se nenhuma estourou. */
  take(keys: readonly RateKey[]): RateDecision;
}

/** Acima disto, a cada pedido limpa as chaves sem pedidos recentes. */
const SWEEP_THRESHOLD = 5000;

export function createRateLimiter(now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  const maxWindow = (rules: readonly RateRule[]) => Math.max(...rules.map((r) => r.windowMs));

  const recent = (key: string, windowMs: number, at: number) => {
    const list = (hits.get(key) ?? []).filter((t) => t > at - windowMs);
    if (list.length > 0) hits.set(key, list);
    else hits.delete(key);
    return list;
  };

  return {
    take(keys) {
      const at = now();
      if (hits.size > SWEEP_THRESHOLD) {
        for (const [key, list] of hits) {
          if (list.every((t) => t <= at - DAY)) hits.delete(key);
        }
      }
      let retryAfterMs = 0;
      for (const { key, rules } of keys) {
        const list = recent(key, maxWindow(rules), at);
        for (const rule of rules) {
          const inWindow = list.filter((t) => t > at - rule.windowMs);
          if (inWindow.length >= rule.limit) {
            // Libera quando o pedido mais antigo que conta para o limite sair da janela.
            const oldest = inWindow[inWindow.length - rule.limit];
            retryAfterMs = Math.max(retryAfterMs, oldest + rule.windowMs - at);
          }
        }
      }
      if (retryAfterMs > 0) return { ok: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
      for (const { key } of keys) hits.set(key, [...(hits.get(key) ?? []), at]);
      return { ok: true };
    },
  };
}
