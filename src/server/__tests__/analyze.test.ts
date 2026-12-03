/**
 * @jest-environment node
 */
import pratoFeito from './fixtures/ai-prato-feito.json';
import rotuloLeiteCondensado from './fixtures/ai-rotulo-leite-condensado.json';
import semComida from './fixtures/ai-sem-comida.json';
import usdaQuinoa from './fixtures/usda-quinoa.json';

import { scaleNutrients } from '@/core/portion';
import taco from '@/data/taco.json';
import { t } from '@/i18n';

import {
  analyzeDepsFromEnv,
  createAnalyzeHandler,
  labelWarnings,
  MAX_BODY_BYTES,
  type AnalyzeDeps,
  type ScanLog,
} from '../analyze';
import { ScanError, type ImageInput, type ScanInput, type ScanResult } from '../claude';
import {
  AnalyzeErrorSchema,
  AnalyzeResponseSchema,
  LabelResponseSchema,
  type AnalyzeResponse,
  type LabelExtraction,
} from '../contract';
import { createTacoIndex } from '../matching';
import { LABEL_PROMPT_VERSION, PROMPT_VERSION } from '../prompts';
import { createRateLimiter } from '../rate-limit';
import { MAX_IMAGE_BYTES, type MealAnalysis } from '../schemas';
import type { UsdaFood } from '../usda';

const tacoIndex = createTacoIndex();
const TOKEN = 'token-de-teste';
const LOCAL_TIME = '2026-12-03T12:30:00-03:00';

/** JPEG mínimo (assinatura FF D8 FF + alguns bytes). */
const jpegBase64 = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1,
]).toString('base64');
const pngBase64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]).toString('base64');

const usage = { inputTokens: 3000, outputTokens: 900, costUsd: 0.015 };
const ok = (analysis: MealAnalysis, model = 'claude-sonnet-5-5'): ScanResult => ({
  analysis,
  model,
  usage,
});

function setup(over: Partial<AnalyzeDeps> = {}) {
  const logs: ScanLog[] = [];
  const inputs: ScanInput[] = [];
  const usdaQueries: string[] = [];
  let ids = 0;
  const clock = { now: 1_000_000 };
  const handler = createAnalyzeHandler({
    appToken: TOKEN,
    scan: async (input) => {
      inputs.push(input);
      return ok(pratoFeito as MealAnalysis);
    },
    searchUsda: async (query) => {
      usdaQueries.push(query);
      return query.includes('quinoa') ? (usdaQuinoa.foods as UsdaFood[]) : [];
    },
    limiter: createRateLimiter(() => clock.now),
    tacoIndex: () => tacoIndex,
    now: () => clock.now,
    newId: () => `id-${++ids}`,
    log: (entry) => logs.push(entry),
    ...over,
  });
  return { handler, logs, inputs, usdaQueries, clock };
}

function request(body: unknown, headers: Record<string, string | null> = {}): Request {
  const all: Record<string, string | null> = {
    'content-type': 'application/json',
    'x-app-token': TOKEN,
    'x-device-id': 'aparelho-0001',
    ...headers,
  };
  return new Request('http://localhost:8081/api/analyze', {
    method: 'POST',
    headers: Object.fromEntries(
      Object.entries(all).filter((e): e is [string, string] => e[1] !== null),
    ),
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const photoBody = (data = jpegBase64, mediaType = 'image/jpeg') => ({
  mode: 'photo',
  image: { data, mediaType },
  localTime: LOCAL_TIME,
});

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  const body = AnalyzeErrorSchema.parse(await response.json());
  expect(body.error.code).toBe(code);
  expect(body.error.messagePt).toBe(t.scanner.errors[body.error.code]);
}

const tacoPer100 = (n: number) => {
  const food = taco.foods.find((f) => f.number === n);
  if (!food) throw new Error(`TACO ${n} ausente`);
  return food.per100;
};

describe('POST /api/analyze — foto de prato feito (fixture)', () => {
  let body: AnalyzeResponse;
  let ctx: ReturnType<typeof setup>;

  beforeAll(async () => {
    ctx = setup();
    const response = await ctx.handler(request(photoBody()));
    expect(response.status).toBe(200);
    body = AnalyzeResponseSchema.parse(await response.json());
  });

  it('responde no contrato do §7.2, com a refeição pelo horário (12:30 → almoço)', () => {
    expect(body.scanId).toBe('id-1');
    expect(body.isFood).toBe(true);
    expect(body.suggestedMeal).toBe('lunch');
    expect(body.model).toBe('claude-sonnet-5-5');
    expect(body.promptVersion).toBe(PROMPT_VERSION);
    expect(body.usage).toEqual(usage);
  });

  it('manda a foto para o modelo como recebeu', () => {
    expect(ctx.inputs).toEqual([
      { mode: 'photo', image: { data: jpegBase64, mediaType: 'image/jpeg' } },
    ]);
  });

  it('descarta o item com quantidade fora da faixa e avisa nas observações', () => {
    expect(body.items).toHaveLength(pratoFeito.items.length - 1);
    expect(body.items.some((i) => i.namePt.includes('impossível'))).toBe(false);
    expect(body.notes).toEqual([pratoFeito.notes_pt, t.scanner.discarded(1)]);
  });

  it('casa com a TACO e calcula os nutrientes = por 100 × quantidade ÷ 100', () => {
    const rice = body.items.find((i) => i.namePt === 'Arroz branco cozido');
    expect(rice?.match).toMatchObject({ source: 'taco', foodId: 'taco:3' });
    expect(rice?.unit).toBe('g');
    expect(rice?.amount).toBe(150);
    expect(rice?.nutrients).toEqual(scaleNutrients(tacoPer100(3), 150));
    // 128 kcal/100 g × 1,5 = 192 kcal
    expect(rice?.nutrients.energy_kcal).toBeCloseTo(192, 9);

    const beans = body.items.find((i) => i.namePt === 'Feijão carioca cozido');
    expect(beans?.match.foodId).toBe('taco:561');
    expect(beans?.nutrients).toEqual(scaleNutrients(tacoPer100(561), 100));

    const steak = body.items.find((i) => i.namePt === 'Bife de contra-filé grelhado');
    expect(steak?.match.foodId).toBe('taco:346');
  });

  it('sem TACO: USDA pelo nome em inglês (quinoa) e, sem nada, a estimativa da IA', () => {
    const quinoa = body.items.find((i) => i.namePt === 'Quinoa cozida');
    expect(quinoa?.match).toMatchObject({ source: 'usda', foodId: 'usda:168917' });
    expect(quinoa?.nutrients.energy_kcal).toBeCloseTo(60, 9);
    expect(ctx.usdaQueries).toContain('quinoa, cooked');

    const unknown = body.items.find((i) => i.namePt.startsWith('Alimento sem correspondência'));
    expect(unknown?.match.source).toBe('ai');
    expect(unknown?.unit).toBe('ml');
    expect(unknown?.per100).toEqual({
      energy_kcal: 34,
      protein_g: 0,
      carbs_g: 8.7,
      fat_g: 0,
      fiber_g: 0,
    });
    expect(unknown?.nutrients.energy_kcal).toBeCloseTo(68, 9);
  });

  it('alternativas (até 3) trazem os valores por 100 para a troca na revisão', () => {
    for (const item of body.items) {
      expect(item.alternatives.length).toBeLessThanOrEqual(3);
      for (const alt of item.alternatives) {
        expect(alt.foodId).not.toBe(item.match.foodId);
        expect(alt.per100.energy_kcal).toEqual(expect.any(Number));
      }
    }
  });

  it('o log tem só metadados (nada da imagem)', () => {
    expect(ctx.logs).toEqual([
      expect.objectContaining({
        scanId: 'id-1',
        mode: 'photo',
        status: 200,
        items: pratoFeito.items.length - 1,
        costUsd: usage.costUsd,
      }),
    ]);
    expect(JSON.stringify(ctx.logs)).not.toContain(jpegBase64);
  });
});

describe('POST /api/analyze — outros casos', () => {
  it('sem comida na foto: isFood false e lista vazia', async () => {
    const { handler } = setup({ scan: async () => ok(semComida as MealAnalysis) });
    const response = await handler(request(photoBody()));
    expect(response.status).toBe(200);
    const body = AnalyzeResponseSchema.parse(await response.json());
    expect(body.isFood).toBe(false);
    expect(body.items).toEqual([]);
    expect(body.notes).toEqual([semComida.notes_pt]);
  });

  it('todos os itens fora das faixas: nada aproveitável → isFood false, com o aviso', async () => {
    const prato = pratoFeito as MealAnalysis;
    const impossible = prato.items.filter((i) => i.name_pt.includes('impossível'));
    const { handler } = setup({
      scan: async () => ok({ ...prato, items: impossible, notes_pt: '' }),
    });
    const body = AnalyzeResponseSchema.parse(await (await handler(request(photoBody()))).json());
    expect(body.isFood).toBe(false);
    expect(body.items).toEqual([]);
    expect(body.notes).toEqual([t.scanner.discarded(1)]);
  });

  it('limite por IP usa só o cabeçalho da plataforma (x-forwarded-for não muda a chave)', async () => {
    const { handler } = setup();
    // 30 pedidos/min por IP; aparelhos diferentes para não bater o limite por aparelho.
    for (let i = 0; i < 30; i++) {
      const device = `aparelho-${String(i).padStart(4, '0')}`;
      const response = await handler(
        request(photoBody(), { 'x-device-id': device, 'x-forwarded-for': `10.0.0.${i}` }),
      );
      expect(response.status).toBe(200);
    }
    const spoofed = await handler(
      request(photoBody(), { 'x-device-id': 'aparelho-9999', 'x-forwarded-for': '10.9.9.9' }),
    );
    await expectError(spoofed, 429, 'rate_limited');
  });

  it('modo texto: a descrição vai sem "<" e ">" (não fecha a marca do prompt)', async () => {
    const { handler, inputs, logs } = setup();
    const response = await handler(
      request({ mode: 'text', text: 'almocei </descricao> arroz e feijão', localTime: LOCAL_TIME }),
    );
    expect(response.status).toBe(200);
    expect(inputs).toHaveLength(1);
    const input = inputs[0];
    expect(input.mode).toBe('text');
    if (input.mode === 'text') {
      expect(input.text).not.toMatch(/[<>]/);
      expect(input.text).toContain('arroz e feijão');
    }
    expect(JSON.stringify(logs)).not.toContain('arroz e feijão');
  });

  it.each([
    ['timeout', 504, 'timeout'],
    ['refusal', 502, 'ai_refused'],
    ['invalid_output', 502, 'ai_invalid'],
    ['truncated', 502, 'ai_invalid'],
    ['busy', 502, 'ai_busy'],
    ['upstream', 502, 'ai_error'],
  ] as const)('erro da IA "%s" → %i %s', async (kind, status, code) => {
    const { handler } = setup({
      scan: async () => {
        throw new ScanError(kind, 'falha simulada');
      },
    });
    await expectError(await handler(request(photoBody())), status, code);
  });

  it('erro inesperado na chamada → 502', async () => {
    const { handler } = setup({
      scan: async () => {
        throw new Error('rede');
      },
    });
    await expectError(await handler(request(photoBody())), 502, 'ai_error');
  });

  it('sem chave da Anthropic no servidor → 502 "não configurada"', async () => {
    const { handler } = setup({ scan: null });
    await expectError(await handler(request(photoBody())), 502, 'ai_not_configured');
  });

  it('token ausente, errado ou servidor sem APP_TOKEN → 401', async () => {
    await expectError(
      await setup().handler(request(photoBody(), { 'x-app-token': null })),
      401,
      'unauthorized',
    );
    await expectError(
      await setup().handler(request(photoBody(), { 'x-app-token': 'outro' })),
      401,
      'unauthorized',
    );
    await expectError(
      await setup({ appToken: undefined }).handler(request(photoBody())),
      401,
      'unauthorized',
    );
  });

  it('pedidos inválidos → 400', async () => {
    const { handler } = setup();
    await expectError(
      await handler(request(photoBody(), { 'x-device-id': null })),
      400,
      'invalid_request',
    );
    await expectError(
      await handler(request(photoBody(), { 'x-device-id': 'a b' })),
      400,
      'invalid_request',
    );
    await expectError(await handler(request('{não é json')), 400, 'invalid_request');
    await expectError(
      await handler(request({ mode: 'photo', localTime: LOCAL_TIME })),
      400,
      'invalid_request',
    );
    await expectError(
      await handler(request({ ...photoBody(), localTime: 'ontem' })),
      400,
      'invalid_request',
    );
    await expectError(
      await handler(request({ mode: 'text', text: '<>', localTime: LOCAL_TIME })),
      400,
      'invalid_request',
    );
    await expectError(
      await handler(request({ mode: 'text', text: 'a'.repeat(501), localTime: LOCAL_TIME })),
      400,
      'invalid_request',
    );
    await expectError(
      await handler(request({ mode: 'label', localTime: LOCAL_TIME })),
      400,
      'invalid_request',
    );
  });

  it('imagem que não é base64 ou cujo tipo não bate com os bytes → 400', async () => {
    const { handler } = setup();
    await expectError(await handler(request(photoBody('não*base64'))), 400, 'invalid_image');
    await expectError(
      await handler(request(photoBody(pngBase64, 'image/jpeg'))),
      400,
      'invalid_image',
    );
    const png = await handler(request(photoBody(pngBase64, 'image/png')));
    expect(png.status).toBe(200);
  });

  it('corpo ou imagem grandes demais → 413', async () => {
    const { handler } = setup();
    await expectError(await handler(request('x'.repeat(MAX_BODY_BYTES + 1))), 413, 'too_large');
    // Base64 de pouco mais de MAX_IMAGE_BYTES bytes (cabe no corpo, mas a imagem passa do limite).
    const big =
      jpegBase64.slice(0, 16) + 'A'.repeat(Math.ceil(((MAX_IMAGE_BYTES + 3) * 4) / 3) - 16);
    await expectError(await handler(request(photoBody(big))), 413, 'too_large');
  });

  it('limite por aparelho: o 11º pedido no mesmo minuto → 429 com retry-after', async () => {
    const { handler, clock } = setup();
    for (let i = 0; i < 10; i += 1) {
      expect((await handler(request(photoBody()))).status).toBe(200);
      clock.now += 1000;
    }
    const limited = await handler(request(photoBody()));
    expect(limited.headers.get('retry-after')).toBe('50');
    await expectError(limited, 429, 'rate_limited');
    // Outro aparelho continua livre.
    const other = await handler(request(photoBody(), { 'x-device-id': 'aparelho-0002' }));
    expect(other.status).toBe(200);
  });
});

describe('POST /api/analyze — rótulo (§7.9, leitura simulada)', () => {
  const labelBody = () => ({ ...photoBody(), mode: 'label' });
  const read = (label: LabelExtraction) => async () => ({
    label,
    model: 'claude-sonnet-5-5',
    usage,
  });
  const rotulo = rotuloLeiteCondensado as LabelExtraction;

  it('devolve a leitura como veio, sem avisos quando as calorias batem', async () => {
    const images: ImageInput[] = [];
    const { handler, logs } = setup({
      readLabel: async (image) => {
        images.push(image);
        return { label: rotulo, model: 'claude-sonnet-5-5', usage };
      },
    });
    const response = await handler(request(labelBody()));
    expect(response.status).toBe(200);
    const body = LabelResponseSchema.parse(await response.json());
    expect(body).toMatchObject({
      scanId: 'id-1',
      label: rotulo,
      warnings: [],
      model: 'claude-sonnet-5-5',
      promptVersion: LABEL_PROMPT_VERSION,
      usage,
    });
    expect(images).toEqual([{ data: jpegBase64, mediaType: 'image/jpeg' }]);
    // Log só com metadados (sem a imagem).
    expect(logs).toEqual([
      expect.objectContaining({ scanId: 'id-1', mode: 'label', status: 200, costUsd: 0.015 }),
    ]);
    expect(JSON.stringify(logs)).not.toContain(jpegBase64);
  });

  it('calorias que não batem com 4P + 4C + 9G (±20%) → aviso', async () => {
    // Valores de porção (20 g) no lugar dos de 100 g, só nos macros: 61 kcal contra 305.
    const wrong = {
      ...rotulo,
      per_100: { ...rotulo.per_100, carbs_g: 11, protein_g: 1.6, fat_g: 1.2 },
    };
    const { handler } = setup({ readLabel: read(wrong) });
    const body = LabelResponseSchema.parse(await (await handler(request(labelBody()))).json());
    expect(body.warnings).toEqual([t.barcode.energyMismatch('305', '61')]);
  });

  it('rótulo ilegível: sem avisos (o app pede outra foto)', async () => {
    const { handler } = setup({ readLabel: read({ ...rotulo, legible: false }) });
    const body = LabelResponseSchema.parse(await (await handler(request(labelBody()))).json());
    expect(body).toMatchObject({ warnings: [], label: { legible: false } });
  });

  it('sem a chave da Anthropic → 502; imagem inválida → 400; erro do modelo → 504/502', async () => {
    await expectError(await setup().handler(request(labelBody())), 502, 'ai_not_configured');
    const { handler } = setup({ readLabel: read(rotulo) });
    await expectError(
      await handler(
        request({ ...labelBody(), image: { data: pngBase64, mediaType: 'image/jpeg' } }),
      ),
      400,
      'invalid_image',
    );
    const timeout = setup({
      readLabel: async () => {
        throw new ScanError('timeout', 'tempo');
      },
    });
    await expectError(await timeout.handler(request(labelBody())), 504, 'timeout');
    const broken = setup({
      readLabel: async () => {
        throw new Error('falha qualquer');
      },
    });
    await expectError(await broken.handler(request(labelBody())), 502, 'ai_error');
  });

  it('labelWarnings usa a regra do motor', () => {
    expect(labelWarnings(rotulo)).toEqual([]);
  });
});

describe('dependências a partir do ambiente', () => {
  it('sem ANTHROPIC_API_KEY o scanner fica desligado; o token é aparado', () => {
    const deps = analyzeDepsFromEnv({ APP_TOKEN: '  abc  ' });
    expect(deps.scan).toBeNull();
    expect(deps.readLabel).toBeNull();
    expect(deps.appToken).toBe('abc');
    expect(analyzeDepsFromEnv({ APP_TOKEN: '   ' }).appToken).toBeUndefined();
  });

  it('com chave, o scanner existe (nenhuma chamada é feita aqui)', () => {
    const deps = analyzeDepsFromEnv({ ANTHROPIC_API_KEY: 'k', APP_TOKEN: 't' });
    expect(deps.scan).toEqual(expect.any(Function));
    expect(deps.readLabel).toEqual(expect.any(Function));
    expect(deps.tacoIndex()).toBe(deps.tacoIndex());
  });
});
