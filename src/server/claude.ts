/**
 * Chamada ao Claude para o scanner (PLANO §7.3), só no servidor.
 *
 * - Endereço fixo da API: o SDK leria ANTHROPIC_BASE_URL do ambiente, e a chave não deve ir a
 *   nenhum outro lugar.
 * - Saída estruturada com o schema zod (`MealAnalysis`); o texto é conferido aqui, depois de ver o
 *   `stop_reason` (recusa e resposta cortada viram erros próprios, não "JSON inválido").
 * - Prazo total de 30 s; uma nova tentativa em 429/529/5xx ou falha de conexão, se couber no prazo.
 * - Sonnet 5.5: se recusar, o próprio servidor da Anthropic tenta o Sonnet 5 (D-080).
 */
import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
} from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type {
  BetaContentBlock,
  BetaContentBlockParam,
  BetaFallbackParam,
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';

import { costOfResponse } from './pricing';
import { PHOTO_INSTRUCTION, PHOTO_SYSTEM, TEXT_SYSTEM, textInstruction } from './prompts';
import { MealAnalysisSchema, type MealAnalysis } from './schemas';

export const ANTHROPIC_API_URL = 'https://api.anthropic.com';

/** Modelos aceitos em SCAN_MODEL (§7.3 e §7.11: comparar Sonnet × Haiku). */
export const SCAN_MODELS = ['claude-sonnet-5-5', 'claude-haiku-5-5'] as const;
export type ScanModel = (typeof SCAN_MODELS)[number];
export const DEFAULT_SCAN_MODEL: ScanModel = 'claude-sonnet-5-5';

/** Valor de SCAN_MODEL fora da lista (ou ausente) usa o padrão. */
export function resolveScanModel(value: string | undefined): ScanModel {
  const model = value?.trim();
  return SCAN_MODELS.find((m) => m === model) ?? DEFAULT_SCAN_MODEL;
}

/**
 * Reserva do Sonnet 5.5 quando ele recusar: o Sonnet 5, nomeado (a lista 'default' pode incluir
 * modelos com retenção de 30 dias — D-049, D-080). O Haiku 5.5 não tem reserva no servidor.
 */
const FALLBACKS: Partial<Record<ScanModel, BetaFallbackParam[]>> = {
  'claude-sonnet-5-5': [{ model: 'claude-sonnet-5' }],
};
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export const SCAN_TIMEOUT_MS = 30_000;
/** Inclui o raciocínio interno do modelo, que também gasta tokens de saída (D-081). */
export const SCAN_MAX_TOKENS = 4096;
/** Esperas antes da nova tentativa (§7.3): 3 s quando a API está sobrecarregada, 1 s no resto. */
export const RETRY_DELAY_MS = { busy: 3000, other: 1000 } as const;
/** Só tenta de novo se ainda sobrar ao menos isto do prazo depois da espera. */
const MIN_ATTEMPT_MS = 8000;

const MEAL_FORMAT = betaZodOutputFormat(MealAnalysisSchema);

export type ScanInput =
  | {
      mode: 'photo';
      image: { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' };
    }
  | { mode: 'text'; text: string };

export type ScanErrorKind =
  'timeout' | 'refusal' | 'truncated' | 'invalid_output' | 'busy' | 'auth' | 'upstream';

export class ScanError extends Error {
  constructor(
    readonly kind: ScanErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ScanError';
  }
}

export interface ScanUsage {
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
}

export interface ScanResult {
  analysis: MealAnalysis;
  /** Modelo que respondeu (o de reserva, se houve troca). */
  model: string;
  usage: ScanUsage;
}

export interface ScannerDeps {
  client: Anthropic;
  model: ScanModel;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** Cliente do SDK: endereço fixo, sem novas tentativas próprias, sem registrar corpo de pedido. */
export function createAnthropicClient(apiKey: string, fetchImpl?: typeof fetch): Anthropic {
  return new Anthropic({
    apiKey,
    baseURL: ANTHROPIC_API_URL,
    maxRetries: 0,
    timeout: SCAN_TIMEOUT_MS,
    logLevel: 'warn',
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
}

export function buildScanRequest(
  input: ScanInput,
  model: ScanModel,
): MessageCreateParamsNonStreaming {
  const content: BetaContentBlockParam[] =
    input.mode === 'photo'
      ? [
          // A imagem vem antes do texto (§7.3).
          {
            type: 'image',
            source: { type: 'base64', media_type: input.image.mediaType, data: input.image.data },
          },
          { type: 'text', text: PHOTO_INSTRUCTION },
        ]
      : [{ type: 'text', text: textInstruction(input.text) }];
  const fallbacks = FALLBACKS[model];
  return {
    model,
    max_tokens: SCAN_MAX_TOKENS,
    system: [
      {
        type: 'text',
        text: input.mode === 'photo' ? PHOTO_SYSTEM : TEXT_SYSTEM,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format: MEAL_FORMAT },
    ...(fallbacks ? { betas: [FALLBACK_BETA], fallbacks } : {}),
  };
}

/** Texto da resposta final: o que vem depois do último bloco `fallback` (o de antes foi recusado). */
function finalText(content: readonly BetaContentBlock[]): string | undefined {
  let start = 0;
  content.forEach((block, i) => {
    if (block.type === 'fallback') start = i + 1;
  });
  for (const block of content.slice(start)) {
    if (block.type === 'text') return block.text;
  }
  return undefined;
}

/** Modelo que de fato respondeu: o da entrada `fallback_message`, se a reserva foi usada. */
function servedModel(message: BetaMessage): string {
  const fallback = message.usage.iterations?.find((it) => it.type === 'fallback_message');
  return fallback && 'model' in fallback && fallback.model ? fallback.model : message.model;
}

export function readScanResponse(message: BetaMessage): ScanResult {
  if (message.stop_reason === 'refusal') {
    throw new ScanError('refusal', 'O modelo recusou a análise.');
  }
  if (message.stop_reason === 'max_tokens') {
    throw new ScanError('truncated', 'Resposta cortada pelo limite de tokens.');
  }
  const text = finalText(message.content);
  if (text === undefined) throw new ScanError('invalid_output', 'Resposta sem texto.');
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ScanError('invalid_output', 'Resposta não é JSON.');
  }
  const parsed = MealAnalysisSchema.safeParse(json);
  if (!parsed.success) throw new ScanError('invalid_output', 'Resposta fora do schema.');
  const usage = message.usage;
  return {
    analysis: parsed.data,
    model: servedModel(message),
    usage: {
      inputTokens:
        usage.input_tokens +
        (usage.cache_creation_input_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0),
      outputTokens: usage.output_tokens,
      costUsd: costOfResponse(message.model, usage),
    },
  };
}

/** Espera antes da nova tentativa, ou `null` quando o erro não vale outra tentativa. */
export function retryDelay(error: unknown): number | null {
  if (error instanceof APIConnectionTimeoutError) return null;
  if (error instanceof APIConnectionError) return RETRY_DELAY_MS.other;
  if (error instanceof APIError && typeof error.status === 'number') {
    if (error.status === 429 || error.status === 529) return RETRY_DELAY_MS.busy;
    if (error.status >= 500) return RETRY_DELAY_MS.other;
  }
  return null;
}

function toScanError(error: unknown): ScanError {
  if (error instanceof ScanError) return error;
  if (error instanceof APIConnectionTimeoutError) {
    return new ScanError('timeout', 'Tempo esgotado na chamada ao modelo.');
  }
  if (error instanceof APIError && typeof error.status === 'number') {
    const { status } = error;
    if (status === 401 || status === 403) {
      return new ScanError('auth', 'Chave da Anthropic recusada.', status);
    }
    if (status === 429 || status === 529) {
      return new ScanError('busy', 'API da Anthropic ocupada.', status);
    }
    return new ScanError('upstream', `Erro da API da Anthropic (${status}).`, status);
  }
  return new ScanError('upstream', 'Falha ao chamar o modelo.');
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Analisa uma foto ou descrição. Lança `ScanError` em qualquer falha. */
export async function analyzeMeal(input: ScanInput, deps: ScannerDeps): Promise<ScanResult> {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? defaultSleep;
  const request = buildScanRequest(input, deps.model);
  const deadline = now() + SCAN_TIMEOUT_MS;
  for (let attempt = 0; ; attempt += 1) {
    const remaining = deadline - now();
    if (remaining <= 0) throw new ScanError('timeout', 'Tempo esgotado na chamada ao modelo.');
    try {
      const message = await deps.client.beta.messages.create(request, {
        timeout: remaining,
        maxRetries: 0,
      });
      return readScanResponse(message);
    } catch (error) {
      const wait = retryDelay(error);
      if (attempt === 0 && wait !== null && deadline - now() - wait >= MIN_ATTEMPT_MS) {
        await sleep(wait);
        continue;
      }
      throw toScanError(error);
    }
  }
}
