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
import type { z } from 'zod';
import type {
  BetaContentBlock,
  BetaContentBlockParam,
  BetaFallbackParam,
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';

import { costOfResponse } from './pricing';
import {
  LABEL_INSTRUCTION,
  LABEL_SYSTEM,
  PHOTO_INSTRUCTION,
  PHOTO_SYSTEM,
  TEXT_SYSTEM,
  textInstruction,
} from './prompts';
import {
  LabelExtractionSchema,
  MealAnalysisSchema,
  type LabelExtraction,
  type MealAnalysis,
} from './schemas';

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
const LABEL_FORMAT = betaZodOutputFormat(LabelExtractionSchema);

export interface ImageInput {
  data: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export type ScanInput = { mode: 'photo'; image: ImageInput } | { mode: 'text'; text: string };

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

export interface LabelResult {
  label: LabelExtraction;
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

/** A imagem vem antes do texto (§7.3). */
function imageThenText(image: ImageInput, text: string): BetaContentBlockParam[] {
  return [
    { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
    { type: 'text', text },
  ];
}

function buildRequest(
  model: ScanModel,
  system: string,
  content: BetaContentBlockParam[],
  format: typeof MEAL_FORMAT | typeof LABEL_FORMAT,
): MessageCreateParamsNonStreaming {
  const fallbacks = FALLBACKS[model];
  return {
    model,
    max_tokens: SCAN_MAX_TOKENS,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format },
    ...(fallbacks ? { betas: [FALLBACK_BETA], fallbacks } : {}),
  };
}

export function buildScanRequest(
  input: ScanInput,
  model: ScanModel,
): MessageCreateParamsNonStreaming {
  return input.mode === 'photo'
    ? buildRequest(model, PHOTO_SYSTEM, imageThenText(input.image, PHOTO_INSTRUCTION), MEAL_FORMAT)
    : buildRequest(
        model,
        TEXT_SYSTEM,
        [{ type: 'text', text: textInstruction(input.text) }],
        MEAL_FORMAT,
      );
}

/** Rótulo (§7.5): a mesma chamada, com o prompt e o schema da tabela nutricional. */
export function buildLabelRequest(
  image: ImageInput,
  model: ScanModel,
): MessageCreateParamsNonStreaming {
  return buildRequest(model, LABEL_SYSTEM, imageThenText(image, LABEL_INSTRUCTION), LABEL_FORMAT);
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

/** Confere a resposta estruturada contra o schema e calcula o uso. Lança `ScanError`. */
function readStructured<S extends z.ZodType>(
  message: BetaMessage,
  schema: S,
): { data: z.infer<S>; model: string; usage: ScanUsage } {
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
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ScanError('invalid_output', 'Resposta fora do schema.');
  const usage = message.usage;
  return {
    data: parsed.data,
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

export function readScanResponse(message: BetaMessage): ScanResult {
  const { data, model, usage } = readStructured(message, MealAnalysisSchema);
  return { analysis: data, model, usage };
}

export function readLabelResponse(message: BetaMessage): LabelResult {
  const { data, model, usage } = readStructured(message, LabelExtractionSchema);
  return { label: data, model, usage };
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

/** Faz a chamada com prazo total e uma nova tentativa (§7.3). Lança `ScanError`. */
async function createWithRetry(
  request: MessageCreateParamsNonStreaming,
  deps: ScannerDeps,
): Promise<BetaMessage> {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? defaultSleep;
  const deadline = now() + SCAN_TIMEOUT_MS;
  for (let attempt = 0; ; attempt += 1) {
    const remaining = deadline - now();
    if (remaining <= 0) throw new ScanError('timeout', 'Tempo esgotado na chamada ao modelo.');
    try {
      return await deps.client.beta.messages.create(request, {
        timeout: remaining,
        maxRetries: 0,
      });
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

/** Analisa uma foto ou descrição. Lança `ScanError` em qualquer falha. */
export async function analyzeMeal(input: ScanInput, deps: ScannerDeps): Promise<ScanResult> {
  return readScanResponse(await createWithRetry(buildScanRequest(input, deps.model), deps));
}

/** Lê a tabela nutricional de um rótulo. Lança `ScanError` em qualquer falha. */
export async function readLabel(image: ImageInput, deps: ScannerDeps): Promise<LabelResult> {
  return readLabelResponse(await createWithRetry(buildLabelRequest(image, deps.model), deps));
}
