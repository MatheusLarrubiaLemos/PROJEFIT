/**
 * Custo de cada análise (PLANO §7.3 e §7.10), em US$ por milhão de tokens.
 *
 * Fonte: tabela de modelos e preços da Anthropic (conferida em 02/12/2026 pela referência da
 * Claude API, atualizada em 03/11/2026). ATUALIZAR À MÃO pela página de preços da Anthropic.
 * Gravar no cache por 5 min custa 1,25 × a entrada; ler do cache, 0,1 × (regra geral da Anthropic;
 * o Sonnet 5.5 tem leitura a US$ 0,10 publicada).
 */
export interface ModelPrice {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}

export const PRICES_PER_MTOK: Record<string, ModelPrice> = {
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  // Modelo de reserva quando o Sonnet 5.5 recusar (D-080).
  'claude-sonnet-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.2 },
  // Pedidos de até 100 mil tokens (os do scanner ficam muito abaixo).
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
};

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** Custo em US$; `null` para um modelo sem preço cadastrado (não inventa). */
export function costUsd(model: string, usage: TokenUsage): number | null {
  const price = PRICES_PER_MTOK[model];
  if (!price) return null;
  return (
    (usage.input_tokens * price.input +
      usage.output_tokens * price.output +
      (usage.cache_creation_input_tokens ?? 0) * price.cacheWrite +
      (usage.cache_read_input_tokens ?? 0) * price.cacheRead) /
    1_000_000
  );
}

/** Uma etapa da resposta (`usage.iterations`): a tentativa recusada e a do modelo de reserva. */
export interface UsageIteration extends Partial<TokenUsage> {
  type: string;
  model?: string | null;
}

export interface ResponseUsage extends TokenUsage {
  iterations?: readonly UsageIteration[] | null;
}

/**
 * Custo de uma resposta inteira. Com troca de modelo (reserva após recusa), cada etapa é cobrada
 * pelo preço do seu modelo; sem etapas, vale o total com o modelo pedido.
 */
export function costOfResponse(requestedModel: string, usage: ResponseUsage): number | null {
  const steps = (usage.iterations ?? []).filter(
    (it) => it.type === 'message' || it.type === 'fallback_message',
  );
  if (steps.length === 0) return costUsd(requestedModel, usage);
  let total = 0;
  for (const step of steps) {
    const cost = costUsd(step.model ?? requestedModel, {
      input_tokens: step.input_tokens ?? 0,
      output_tokens: step.output_tokens ?? 0,
      cache_creation_input_tokens: step.cache_creation_input_tokens,
      cache_read_input_tokens: step.cache_read_input_tokens,
    });
    if (cost === null) return null;
    total += cost;
  }
  return total;
}
