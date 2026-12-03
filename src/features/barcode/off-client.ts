/**
 * Open Food Facts, chamado direto do aparelho (PLANO §6.3). Leitura sem autenticação, com
 * User-Agent próprio. Limite do OFF: 100 consultas de produto por minuto (por usuário, já que
 * cada aparelho chama sozinho).
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { z } from 'zod';

export const OFF_PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product';

/**
 * Campos pedidos (§6.3), mais a base dos valores do produto preparado (o achocolatado em pó vem
 * por 100 g, mas preparado com leite vem por 100 mL; D-095). O resto da ficha não é usado.
 */
export const OFF_FIELDS = [
  'product_name',
  'product_name_pt',
  'brands',
  'quantity',
  'serving_size',
  'serving_quantity',
  'nutriments',
  'nutriscore_grade',
  'nova_group',
  'image_front_small_url',
  'nutrition_data_per',
  'nutrition_data_prepared_per',
] as const;

export const OFF_TIMEOUT_MS = 10_000;

const NumberLike = z.union([z.number(), z.string()]).nullish();

export const OffProductSchema = z.object({
  product_name: z.string().nullish(),
  product_name_pt: z.string().nullish(),
  brands: z.string().nullish(),
  quantity: z.string().nullish(),
  serving_size: z.string().nullish(),
  serving_quantity: NumberLike,
  nutriments: z.record(z.string(), z.unknown()).nullish(),
  nutriscore_grade: z.string().nullish(),
  nova_group: NumberLike,
  image_front_small_url: z.string().nullish(),
  nutrition_data_per: z.string().nullish(),
  nutrition_data_prepared_per: z.string().nullish(),
});

export type OffProduct = z.infer<typeof OffProductSchema>;

const OffResponseSchema = z.object({
  status: NumberLike,
  product: OffProductSchema.nullish(),
});

export type OffErrorCode = 'offline' | 'timeout' | 'rate_limited' | 'unavailable';

export type OffResult =
  | { kind: 'found'; product: OffProduct }
  | { kind: 'not_found' }
  | { kind: 'error'; code: OffErrorCode };

export function offProductUrl(ean: string): string {
  return `${OFF_PRODUCT_URL}/${encodeURIComponent(ean)}?fields=${OFF_FIELDS.join(',')}`;
}

/**
 * "ProjeFit/0.1.0 (contato)", como o OFF pede. Sem o contato configurado (D-003), vai só o nome
 * e a versão.
 */
export function offUserAgent(version: string, contact?: string): string {
  const email = contact?.trim();
  return email ? `ProjeFit/${version} (${email})` : `ProjeFit/${version}`;
}

export interface OffClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  userAgent?: string;
}

function defaultUserAgent(): string {
  return offUserAgent(
    Constants.expoConfig?.version ?? '1.0.0',
    process.env.EXPO_PUBLIC_CONTACT_EMAIL,
  );
}

/**
 * No aparelho vai o User-Agent do app, como o OFF pede. No navegador, não: ele manda o próprio, e
 * um cabeçalho `user-agent` do app viraria uma consulta prévia de CORS (ou seria ignorado).
 */
export function offHeaders(
  userAgent: string | undefined,
  platform: string = Platform.OS,
): Record<string, string> {
  return platform === 'web'
    ? { accept: 'application/json' }
    : { accept: 'application/json', 'user-agent': userAgent ?? defaultUserAgent() };
}

/** Busca um produto pelo código (já normalizado). Não lança: falhas viram `kind: 'error'`. */
export async function fetchOffProduct(
  ean: string,
  options: OffClientOptions = {},
): Promise<OffResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? OFF_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchImpl(offProductUrl(ean), {
      headers: offHeaders(options.userAgent),
      signal: controller.signal,
    });
  } catch {
    return { kind: 'error', code: controller.signal.aborted ? 'timeout' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 429) return { kind: 'error', code: 'rate_limited' };
  if (!response.ok && response.status !== 404) return { kind: 'error', code: 'unavailable' };

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return response.status === 404 ? { kind: 'not_found' } : { kind: 'error', code: 'unavailable' };
  }
  const parsed = OffResponseSchema.safeParse(json);
  if (!parsed.success) return { kind: 'error', code: 'unavailable' };
  const { status, product } = parsed.data;
  if (response.status === 404 || Number(status) !== 1 || !product) return { kind: 'not_found' };
  return { kind: 'found', product };
}
