/**
 * POST /api/analyze (PLANO §7.2–7.6, §7.10): confere token, aparelho, limite, tamanho e tipo;
 * chama o modelo; descarta itens fora das faixas (§7.4); casa cada item com a base; responde.
 * Nunca registra a imagem nem o texto do usuário em log: só metadados.
 */
import { checkDeclaredEnergy } from '@/core/label';
import { mealForTime } from '@/core/meals';
import { AMOUNT_RANGE, GRAMS_PER_100_MAX, KCAL_PER_100_RANGE } from '@/core/ranges';
import { t } from '@/i18n';
import { formatNumber } from '@/i18n/format';

import {
  analyzeMeal,
  createAnthropicClient,
  readLabel,
  resolveScanModel,
  ScanError,
} from './claude';
import type { ImageInput, LabelResult, ScanInput, ScanResult } from './claude';
import {
  APP_TOKEN_HEADER,
  DEVICE_ID_HEADER,
  type AnalyzeErrorCode,
  type AnalyzeResponse,
  type LabelExtraction,
  type LabelResponse,
  type ScannedItem,
} from './contract';
import { serverUuid } from './ids';
import { createTacoIndex, matchItem, type FoodMatch } from './matching';
import { LABEL_PROMPT_VERSION, PROMPT_VERSION } from './prompts';
import { createRateLimiter, DEVICE_RULES, IP_RULES, type RateLimiter } from './rate-limit';
import {
  AnalyzeRequestSchema,
  MAX_IMAGE_BYTES,
  type AnalysisItem,
  type MealAnalysis,
} from './schemas';
import { createUsdaSearch, type UsdaSearch } from './usda';

/** Um prato com mais itens que isso é quase certamente um erro de leitura. */
export const MAX_ITEMS = 20;
/** JSON com a imagem em base64 (4/3 do tamanho) mais folga para os outros campos. */
export const MAX_BODY_BYTES = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8 * 1024;

const DEVICE_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export interface ScanLog {
  scanId: string | null;
  mode: string | null;
  status: number;
  code?: AnalyzeErrorCode;
  model?: string;
  latencyMs: number;
  items?: number;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number | null;
}

export interface AnalyzeDeps {
  /** APP_TOKEN do servidor; sem ele, todo pedido é recusado. */
  appToken: string | undefined;
  /** `null` quando falta a chave da Anthropic. */
  scan: ((input: ScanInput) => Promise<ScanResult>) | null;
  /** Leitura do rótulo (modo `label`); ausente ou `null` sem a chave da Anthropic. */
  readLabel?: ((image: ImageInput) => Promise<LabelResult>) | null;
  searchUsda?: UsdaSearch;
  limiter: RateLimiter;
  tacoIndex: () => ReturnType<typeof createTacoIndex>;
  now?: () => number;
  newId?: () => string;
  log?: (entry: ScanLog) => void;
}

const errorBody = (code: AnalyzeErrorCode) => ({
  error: { code, messagePt: t.scanner.errors[code] },
});

/** Bytes que o base64 representa (sem decodificar tudo). */
export function base64Bytes(data: string): number {
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.floor((data.length * 3) / 4) - padding;
}

/** Confere a assinatura do arquivo: o tipo declarado precisa bater com os primeiros bytes. */
export function matchesMediaType(data: string, mediaType: string): boolean {
  let head: string;
  try {
    head = atob(data.slice(0, 16));
  } catch {
    return false;
  }
  const bytes = Array.from(head, (c) => c.charCodeAt(0));
  const starts = (sig: readonly number[], offset = 0) =>
    sig.every((b, i) => bytes[offset + i] === b);
  switch (mediaType) {
    case 'image/jpeg':
      return starts([0xff, 0xd8, 0xff]);
    case 'image/png':
      return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/webp':
      return starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8);
    default:
      return false;
  }
}

const finiteIn = (v: number, min: number, max: number) =>
  Number.isFinite(v) && v >= min && v <= max;

/** Item dentro das faixas do §7.4 (e com nome). */
export function isValidItem(item: AnalysisItem): boolean {
  const e = item.estimate_per_100;
  return (
    item.name_pt.trim().length > 0 &&
    finiteIn(item.estimated_amount, AMOUNT_RANGE.min, AMOUNT_RANGE.max) &&
    finiteIn(e.energy_kcal, KCAL_PER_100_RANGE.min, KCAL_PER_100_RANGE.max) &&
    // proteína, carboidrato, gordura e fibra por 100 g
    [e.protein_g, e.carbs_g, e.fat_g, e.fiber_g].every((v) => finiteIn(v, 0, GRAMS_PER_100_MAX))
  );
}

/** Hora local "HH:MM" do horário enviado pelo app (o texto já vem no fuso do aparelho). */
export function localHhmm(localTime: string): string {
  return localTime.slice(11, 16);
}

/** A descrição vai entre marcas no prompt: sem "<" e ">" ela não consegue fechar a marca. */
export function cleanDescription(text: string): string {
  return text.replace(/[<>]/g, ' ').trim();
}

/**
 * IP do cliente só pelo cabeçalho que a plataforma (Cloudflare, no EAS Hosting) grava e o cliente
 * não consegue forjar; `x-forwarded-for` vem do cliente e não serve para limite.
 */
function clientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip')?.trim() || 'local';
}

const ref = (m: FoodMatch) => ({
  source: m.source,
  foodId: m.foodId,
  name: m.name,
  score: Math.round(m.score * 1000) / 1000,
});

/**
 * Avisos da leitura do rótulo (§7.5): a conferência 4P + 4C + 9G ≈ kcal (±20%), feita com a regra
 * do motor (src/core/label.ts). Rótulo ilegível não tem avisos: o app pede outra foto.
 */
export function labelWarnings(label: LabelExtraction): string[] {
  if (!label.legible) return [];
  const { energy_kcal, protein_g, carbs_g, fat_g } = label.per_100;
  const check = checkDeclaredEnergy({ energy_kcal, protein_g, carbs_g, fat_g });
  return check.ok
    ? []
    : [
        t.barcode.energyMismatch(
          formatNumber(check.declaredKcal, 0),
          formatNumber(check.computedKcal, 0),
        ),
      ];
}

/** Erro do modelo → código da resposta (§7.2) e status HTTP. */
function scanErrorCode(error: unknown): AnalyzeErrorCode {
  if (!(error instanceof ScanError)) return 'ai_error';
  switch (error.kind) {
    case 'timeout':
      return 'timeout';
    case 'refusal':
      return 'ai_refused';
    case 'truncated':
    case 'invalid_output':
      return 'ai_invalid';
    case 'busy':
      return 'ai_busy';
    default:
      return 'ai_error';
  }
}

export interface ProcessedScan {
  isFood: boolean;
  notes: string[];
  items: ScannedItem[];
}

/**
 * Da resposta do modelo aos itens do app: limita a quantidade, descarta itens fora das faixas
 * (§7.4) e casa cada um com a base (§7.6). O mesmo caminho serve o handler e o `eval:scan`.
 */
export async function processAnalysis(
  analysis: MealAnalysis,
  deps: {
    tacoIndex: ReturnType<typeof createTacoIndex>;
    searchUsda?: UsdaSearch;
    newId?: () => string;
  },
): Promise<ProcessedScan> {
  const newId = deps.newId ?? serverUuid;
  const notes: string[] = analysis.notes_pt.trim() ? [analysis.notes_pt.trim()] : [];
  const capped = analysis.items.slice(0, MAX_ITEMS);
  if (analysis.items.length > MAX_ITEMS) notes.push(t.scanner.tooManyItems(MAX_ITEMS));
  const valid = capped.filter(isValidItem);
  if (valid.length < capped.length) notes.push(t.scanner.discarded(capped.length - valid.length));
  // Todos descartados pelas faixas: nada aproveitável (a observação diz quantos).
  const isFood = analysis.is_food && valid.length > 0;

  const items: ScannedItem[] = isFood
    ? await Promise.all(
        valid.map(async (item) => {
          const matched = await matchItem(item, {
            tacoIndex: deps.tacoIndex,
            searchUsda: deps.searchUsda,
          });
          return {
            id: newId(),
            namePt: item.name_pt.trim(),
            nameEn: item.name_en.trim(),
            amount: Math.round(item.estimated_amount),
            unit: item.is_beverage ? ('ml' as const) : ('g' as const),
            portionDescription: item.portion_description.trim(),
            confidence: item.confidence,
            preparation: item.preparation,
            match: ref(matched.match),
            alternatives: matched.alternatives.map((a) => ({ ...ref(a), per100: a.per100 })),
            per100: matched.match.per100,
            nutrients: matched.nutrients,
          };
        }),
      )
    : [];
  return { isFood, notes, items };
}

export function createAnalyzeHandler(deps: AnalyzeDeps): (request: Request) => Promise<Response> {
  const now = deps.now ?? Date.now;
  const newId = deps.newId ?? serverUuid;
  const log = deps.log ?? ((entry: ScanLog) => console.info(JSON.stringify(entry)));

  return async (request) => {
    const started = now();
    let mode: string | null = null;
    let scanId: string | null = null;

    const fail = (
      status: number,
      code: AnalyzeErrorCode,
      extra: Partial<ScanLog> = {},
      headers?: HeadersInit,
    ) => {
      log({ scanId, mode, status, code, latencyMs: now() - started, ...extra });
      return Response.json(errorBody(code), { status, headers });
    };

    if (!deps.appToken || request.headers.get(APP_TOKEN_HEADER) !== deps.appToken) {
      return fail(401, 'unauthorized');
    }
    const deviceId = request.headers.get(DEVICE_ID_HEADER) ?? '';
    if (!DEVICE_ID_PATTERN.test(deviceId)) return fail(400, 'invalid_request');

    const decision = deps.limiter.take([
      { key: `device:${deviceId}`, rules: DEVICE_RULES },
      { key: `ip:${clientIp(request)}`, rules: IP_RULES },
    ]);
    if (!decision.ok) {
      return fail(429, 'rate_limited', {}, { 'retry-after': String(decision.retryAfterSec) });
    }

    const declared = Number(request.headers.get('content-length') ?? '0');
    if (declared > MAX_BODY_BYTES) return fail(413, 'too_large');
    let raw: string;
    try {
      raw = await request.text();
    } catch {
      return fail(400, 'invalid_request');
    }
    if (raw.length > MAX_BODY_BYTES) return fail(413, 'too_large');

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return fail(400, 'invalid_request');
    }
    const parsed = AnalyzeRequestSchema.safeParse(json);
    if (!parsed.success) return fail(400, 'invalid_request');
    const body = parsed.data;
    mode = body.mode;

    let image: ImageInput | null = null;
    if (body.mode === 'photo' || body.mode === 'label') {
      if (!body.image) return fail(400, 'invalid_request');
      const { data, mediaType } = body.image;
      if (!BASE64_PATTERN.test(data)) return fail(400, 'invalid_image');
      if (base64Bytes(data) > MAX_IMAGE_BYTES) return fail(413, 'too_large');
      if (!matchesMediaType(data, mediaType)) return fail(400, 'invalid_image');
      image = { data, mediaType };
    }

    const failFromModel = (error: unknown) => {
      if (error instanceof ScanError && error.kind === 'auth') {
        console.error('ANTHROPIC_API_KEY recusada pela API.');
      }
      const code = scanErrorCode(error);
      return fail(code === 'timeout' ? 504 : 502, code);
    };

    if (body.mode === 'label' && image) {
      const readLabelFn = deps.readLabel;
      if (!readLabelFn) return fail(502, 'ai_not_configured');
      scanId = newId();
      let read: LabelResult;
      try {
        read = await readLabelFn(image);
      } catch (error) {
        return failFromModel(error);
      }
      const latencyMs = now() - started;
      const response: LabelResponse = {
        scanId,
        label: read.label,
        warnings: labelWarnings(read.label),
        model: read.model,
        promptVersion: LABEL_PROMPT_VERSION,
        latencyMs,
        usage: read.usage,
      };
      log({
        scanId,
        mode,
        status: 200,
        model: read.model,
        latencyMs,
        inputTokens: read.usage.inputTokens,
        outputTokens: read.usage.outputTokens,
        costUsd: read.usage.costUsd,
      });
      return Response.json(response);
    }

    let input: ScanInput;
    if (image) {
      input = { mode: 'photo', image };
    } else {
      const text = cleanDescription(body.text ?? '');
      if (!text) return fail(400, 'invalid_request');
      input = { mode: 'text', text };
    }

    if (!deps.scan) return fail(502, 'ai_not_configured');
    scanId = newId();

    let result: ScanResult;
    try {
      result = await deps.scan(input);
    } catch (error) {
      return failFromModel(error);
    }

    const { isFood, notes, items } = await processAnalysis(result.analysis, {
      tacoIndex: deps.tacoIndex(),
      searchUsda: deps.searchUsda,
      newId,
    });

    const latencyMs = now() - started;
    const response: AnalyzeResponse = {
      scanId,
      isFood,
      suggestedMeal: mealForTime(localHhmm(body.localTime)),
      notes,
      items,
      model: result.model,
      promptVersion: PROMPT_VERSION,
      latencyMs,
      usage: result.usage,
    };
    log({
      scanId,
      mode,
      status: 200,
      model: result.model,
      latencyMs,
      items: items.length,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      costUsd: result.usage.costUsd,
    });
    return Response.json(response);
  };
}

/** Dependências reais, lidas do ambiente do servidor (chaves só aqui). */
export function analyzeDepsFromEnv(
  env: Record<string, string | undefined> = process.env,
): AnalyzeDeps {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  const model = resolveScanModel(env.SCAN_MODEL);
  const client = apiKey ? createAnthropicClient(apiKey) : null;
  let index: ReturnType<typeof createTacoIndex> | undefined;
  return {
    appToken: env.APP_TOKEN?.trim() || undefined,
    scan: client ? (input) => analyzeMeal(input, { client, model }) : null,
    readLabel: client ? (image) => readLabel(image, { client, model }) : null,
    searchUsda: createUsdaSearch(env.USDA_API_KEY?.trim()),
    limiter: createRateLimiter(),
    tacoIndex: () => (index ??= createTacoIndex()),
  };
}
