/**
 * Cliente do POST /api/analyze (§7.2). Em desenvolvimento a URL relativa vai para o servidor do
 * Expo; em produção, para EXPO_PUBLIC_API_URL (Fase 10). O token do app é público por natureza
 * (§7.10): a chave da Anthropic nunca passa por aqui.
 */
import type { z } from 'zod';

import {
  AnalyzeErrorSchema,
  AnalyzeResponseSchema,
  APP_TOKEN_HEADER,
  DEVICE_ID_HEADER,
  LabelResponseSchema,
  type AnalyzeErrorCode,
  type AnalyzeResponse,
  type LabelResponse,
} from '@/server/contract';
import { t } from '@/i18n';

/**
 * Pior caso do servidor (30 s do modelo + 8 s da USDA, em paralelo entre itens) mais o envio da
 * foto numa rede lenta: abaixo disso o app desistiria de uma análise já cobrada.
 */
export const CLIENT_TIMEOUT_MS = 60_000;

type ImageBody = { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' };

export type AnalyzeBody =
  | { mode: 'photo'; image: ImageBody; localTime: string }
  | { mode: 'text'; text: string; localTime: string };

/** Rótulo (§7.9): mesma rota, resposta própria. */
export interface LabelBody {
  mode: 'label';
  image: ImageBody;
  localTime: string;
}

export type ClientErrorCode = AnalyzeErrorCode | 'offline' | 'client_timeout' | 'bad_response';

export type ApiOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; code: ClientErrorCode; message: string; retryAfterSec?: number };

export type AnalyzeOutcome = ApiOutcome<AnalyzeResponse>;
export type LabelOutcome = ApiOutcome<LabelResponse>;

export interface AnalyzeClientOptions {
  deviceId: string;
  fetchImpl?: typeof fetch;
  apiUrl?: string;
  appToken?: string;
  timeoutMs?: number;
}

export function analyzeUrl(apiUrl = process.env.EXPO_PUBLIC_API_URL ?? ''): string {
  return `${apiUrl.trim().replace(/\/+$/, '')}/api/analyze`;
}

/** Hora local com o fuso do aparelho ("2026-12-03T12:30:00-03:00"): o servidor usa a hora. */
export function localTimeIso(date: Date = new Date()): string {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(offset / 60)}:${pad(offset % 60)}`
  );
}

const clientError = (
  code: ClientErrorCode,
): { ok: false; code: ClientErrorCode; message: string } => ({
  ok: false,
  code,
  message:
    code === 'offline' || code === 'client_timeout' || code === 'bad_response'
      ? t.scanner.clientErrors[code]
      : t.scanner.errors[code],
});

async function postAnalyze<S extends z.ZodType>(
  body: AnalyzeBody | LabelBody,
  schema: S,
  options: AnalyzeClientOptions,
): Promise<ApiOutcome<z.infer<S>>> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? CLIENT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchImpl(analyzeUrl(options.apiUrl), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [APP_TOKEN_HEADER]: options.appToken ?? process.env.EXPO_PUBLIC_APP_TOKEN ?? '',
        [DEVICE_ID_HEADER]: options.deviceId,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    return clientError(controller.signal.aborted ? 'client_timeout' : 'offline');
  } finally {
    clearTimeout(timer);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return clientError('bad_response');
  }
  if (response.ok) {
    const parsed = schema.safeParse(json);
    return parsed.success ? { ok: true, data: parsed.data } : clientError('bad_response');
  }
  const failure = AnalyzeErrorSchema.safeParse(json);
  if (!failure.success) return clientError('bad_response');
  const retryAfter = Number(response.headers.get('retry-after'));
  return {
    ok: false,
    code: failure.data.error.code,
    message: failure.data.error.messagePt,
    ...(Number.isFinite(retryAfter) && retryAfter > 0 ? { retryAfterSec: retryAfter } : {}),
  };
}

export function analyzeRemote(
  body: AnalyzeBody,
  options: AnalyzeClientOptions,
): Promise<AnalyzeOutcome> {
  return postAnalyze(body, AnalyzeResponseSchema, options);
}

export function analyzeLabelRemote(
  body: LabelBody,
  options: AnalyzeClientOptions,
): Promise<LabelOutcome> {
  return postAnalyze(body, LabelResponseSchema, options);
}
