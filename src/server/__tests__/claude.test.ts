/**
 * @jest-environment node
 */
import pratoFeito from './fixtures/ai-prato-feito.json';
import rotulo from './fixtures/ai-rotulo-leite-condensado.json';

import {
  analyzeMeal,
  buildLabelRequest,
  buildScanRequest,
  createAnthropicClient,
  DEFAULT_SCAN_MODEL,
  readLabel,
  readLabelResponse,
  readScanResponse,
  resolveScanModel,
  RETRY_DELAY_MS,
  SCAN_MAX_TOKENS,
  SCAN_TIMEOUT_MS,
  ScanError,
  type ScanInput,
} from '../claude';
import { costUsd } from '../pricing';
import {
  LABEL_INSTRUCTION,
  LABEL_SYSTEM,
  PHOTO_INSTRUCTION,
  PHOTO_SYSTEM,
  TEXT_SYSTEM,
} from '../prompts';

const photo: ScanInput = {
  mode: 'photo',
  image: { data: '/9j/4AAQSkZJRgABAQ==', mediaType: 'image/jpeg' },
};

interface Sent {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}

/** Mensagem da API no formato do Messages API. */
function message(over: Record<string, unknown> = {}) {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-5',
    content: [{ type: 'text', text: JSON.stringify(pratoFeito) }],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 3000,
      output_tokens: 900,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
    ...over,
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const apiError = (status: number, type: string) =>
  json(status, { type: 'error', error: { type, message: type } });

/** `fetch` falso: devolve as respostas na ordem e guarda o que o SDK enviou. */
function fakeFetch(responses: (Response | 'hang')[]) {
  const sent: Sent[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    const next = responses.shift();
    if (!next) throw new Error('sem resposta preparada');
    if (next === 'hang') {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        );
      });
    }
    return next;
  }) as typeof fetch;
  return { impl, sent };
}

describe('modelo do scanner', () => {
  it('SCAN_MODEL aceita só Sonnet 5.5 e Haiku 5.5; o resto usa o padrão', () => {
    expect(resolveScanModel(undefined)).toBe('claude-sonnet-5-5');
    expect(resolveScanModel(' claude-haiku-5-5 ')).toBe('claude-haiku-5-5');
    expect(resolveScanModel('claude-opus-5-5')).toBe(DEFAULT_SCAN_MODEL);
  });
});

describe('pedido ao Claude (§7.3)', () => {
  it('foto: imagem antes do texto, sistema em cache, esforço baixo e schema', () => {
    const req = buildScanRequest(photo, 'claude-sonnet-5-5');
    expect(req.model).toBe('claude-sonnet-5-5');
    expect(req.max_tokens).toBe(SCAN_MAX_TOKENS);
    expect(req.system).toEqual([
      { type: 'text', text: PHOTO_SYSTEM, cache_control: { type: 'ephemeral' } },
    ]);
    const content = req.messages[0].content as { type: string; text?: string }[];
    expect(content.map((b) => b.type)).toEqual(['image', 'text']);
    expect(content[1].text).toBe(PHOTO_INSTRUCTION);
    expect(req.output_config?.effort).toBe('low');
    expect(req.output_config?.format?.type).toBe('json_schema');
  });

  it('Sonnet 5.5 tem o Sonnet 5 como reserva; o Haiku 5.5 não tem reserva', () => {
    const sonnet = buildScanRequest(photo, 'claude-sonnet-5-5');
    expect(sonnet.fallbacks).toEqual([{ model: 'claude-sonnet-5' }]);
    expect(sonnet.betas).toEqual(['server-side-fallback-2026-07-01']);
    const haiku = buildScanRequest(photo, 'claude-haiku-5-5');
    expect(haiku.fallbacks).toBeUndefined();
    expect(haiku.betas).toBeUndefined();
  });

  it('texto: só a descrição delimitada, com o sistema do modo texto', () => {
    const req = buildScanRequest({ mode: 'text', text: 'arroz e feijão' }, 'claude-haiku-5-5');
    expect(req.system).toEqual([
      { type: 'text', text: TEXT_SYSTEM, cache_control: { type: 'ephemeral' } },
    ]);
    const content = req.messages[0].content as { type: string; text: string }[];
    expect(content).toHaveLength(1);
    expect(content[0].text).toContain('<descricao>\narroz e feijão\n</descricao>');
  });
});

describe('rótulo (§7.5)', () => {
  it('imagem antes do texto, sistema do rótulo e o schema da tabela nutricional', () => {
    const req = buildLabelRequest(photo.image, 'claude-sonnet-5-5');
    expect(req.system).toEqual([
      { type: 'text', text: LABEL_SYSTEM, cache_control: { type: 'ephemeral' } },
    ]);
    const content = req.messages[0].content as { type: string; text?: string }[];
    expect(content.map((b) => b.type)).toEqual(['image', 'text']);
    expect(content[1].text).toBe(LABEL_INSTRUCTION);
    const schema = JSON.stringify(req.output_config?.format);
    expect(schema).toContain('per_100');
    expect(schema).toContain('other_nutrients');
    expect(req.output_config?.effort).toBe('low');
  });

  it('lê a resposta com o schema do rótulo; fora do schema é erro', async () => {
    const { impl, sent } = fakeFetch([
      json(200, message({ content: [{ type: 'text', text: JSON.stringify(rotulo) }] })),
    ]);
    const result = await readLabel(photo.image, {
      client: createAnthropicClient('chave-de-teste', impl),
      model: 'claude-sonnet-5-5',
    });
    expect(result.label).toEqual(rotulo);
    expect(result.usage).toMatchObject({ inputTokens: 3000, outputTokens: 900 });
    expect(sent).toHaveLength(1);
    // Um prato não serve como rótulo.
    expect(() => readLabelResponse(message() as never)).toThrow('Resposta fora do schema.');
  });
});

describe('chamada pelo SDK (fetch falso, sem rede)', () => {
  it('vai para api.anthropic.com com a chave do servidor e devolve a análise', async () => {
    const { impl, sent } = fakeFetch([json(200, message())]);
    const result = await analyzeMeal(photo, {
      client: createAnthropicClient('chave-de-teste', impl),
      model: 'claude-sonnet-5-5',
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].url.startsWith('https://api.anthropic.com/v1/messages')).toBe(true);
    // O SDK 1.16 envia a chave como Bearer (e nenhuma outra credencial do ambiente).
    expect(sent[0].headers.get('authorization')).toBe('Bearer chave-de-teste');
    expect(sent[0].headers.get('x-api-key')).toBeNull();
    expect(sent[0].headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    expect(sent[0].body).toMatchObject({
      model: 'claude-sonnet-5-5',
      fallbacks: [{ model: 'claude-sonnet-5' }],
    });
    expect(sent[0].body.betas).toBeUndefined();
    expect(result.analysis.items).toHaveLength(pratoFeito.items.length);
    expect(result.model).toBe('claude-sonnet-5-5');
    expect(result.usage).toEqual({
      inputTokens: 3000,
      outputTokens: 900,
      costUsd: costUsd('claude-sonnet-5-5', { input_tokens: 3000, output_tokens: 900 }),
    });
  });

  it('API sobrecarregada (529): espera 3 s e tenta uma vez de novo', async () => {
    const { impl, sent } = fakeFetch([apiError(529, 'overloaded_error'), json(200, message())]);
    const waits: number[] = [];
    const result = await analyzeMeal(photo, {
      client: createAnthropicClient('k', impl),
      model: 'claude-haiku-5-5',
      sleep: async (ms) => void waits.push(ms),
    });
    expect(waits).toEqual([RETRY_DELAY_MS.busy]);
    expect(sent).toHaveLength(2);
    expect(result.analysis.is_food).toBe(true);
  });

  it('erro 5xx duas vezes: uma nova tentativa (1 s) e depois erro da IA', async () => {
    const { impl, sent } = fakeFetch([apiError(500, 'api_error'), apiError(500, 'api_error')]);
    const waits: number[] = [];
    await expect(
      analyzeMeal(photo, {
        client: createAnthropicClient('k', impl),
        model: 'claude-haiku-5-5',
        sleep: async (ms) => void waits.push(ms),
      }),
    ).rejects.toMatchObject({ kind: 'upstream', status: 500 });
    expect(waits).toEqual([RETRY_DELAY_MS.other]);
    expect(sent).toHaveLength(2);
  });

  it('chave recusada (401): sem nova tentativa', async () => {
    const { impl, sent } = fakeFetch([apiError(401, 'authentication_error')]);
    await expect(
      analyzeMeal(photo, { client: createAnthropicClient('k', impl), model: 'claude-haiku-5-5' }),
    ).rejects.toMatchObject({ kind: 'auth' });
    expect(sent).toHaveLength(1);
  });

  it('tempo esgotado: erro "timeout" sem nova tentativa', async () => {
    const { impl, sent } = fakeFetch(['hang']);
    let calls = 0;
    // Primeira leitura do relógio fixa o prazo; as seguintes dizem que só sobram 50 ms.
    const now = () => (calls++ === 0 ? 0 : SCAN_TIMEOUT_MS - 50);
    await expect(
      analyzeMeal(photo, {
        client: createAnthropicClient('k', impl),
        model: 'claude-haiku-5-5',
        now,
      }),
    ).rejects.toMatchObject({ kind: 'timeout' });
    expect(sent).toHaveLength(1);
  });

  it('sem tempo para esperar e tentar de novo: devolve o erro na hora', async () => {
    const { impl, sent } = fakeFetch([apiError(529, 'overloaded_error')]);
    let calls = 0;
    const now = () => (calls++ === 0 ? 0 : SCAN_TIMEOUT_MS - 5000);
    await expect(
      analyzeMeal(photo, {
        client: createAnthropicClient('k', impl),
        model: 'claude-haiku-5-5',
        now,
        sleep: async () => undefined,
      }),
    ).rejects.toMatchObject({ kind: 'busy' });
    expect(sent).toHaveLength(1);
  });
});

describe('leitura da resposta', () => {
  it('recusa vira erro próprio', () => {
    expect(() =>
      readScanResponse(message({ stop_reason: 'refusal', content: [] }) as never),
    ).toThrow(expect.objectContaining({ kind: 'refusal' }) as unknown as Error);
  });

  it('resposta cortada (max_tokens) e JSON fora do schema viram erros', () => {
    const cut = message({ stop_reason: 'max_tokens' });
    expect(() => readScanResponse(cut as never)).toThrow(ScanError);
    const bad = message({ content: [{ type: 'text', text: '{"is_food": "sim"}' }] });
    expect(() => readScanResponse(bad as never)).toThrow(
      expect.objectContaining({ kind: 'invalid_output' }) as unknown as Error,
    );
    const notJson = message({ content: [{ type: 'text', text: 'Desculpe.' }] });
    expect(() => readScanResponse(notJson as never)).toThrow(
      expect.objectContaining({ kind: 'invalid_output' }) as unknown as Error,
    );
  });

  it('com troca para a reserva: lê o texto depois do bloco fallback e cobra cada etapa', () => {
    const served = message({
      content: [
        { type: 'text', text: '{"is_food": tr' },
        {
          type: 'fallback',
          from: { model: 'claude-sonnet-5-5' },
          to: { model: 'claude-sonnet-5' },
          trigger: { type: 'refusal' },
        },
        { type: 'text', text: JSON.stringify(pratoFeito) },
      ],
      usage: {
        input_tokens: 6000,
        output_tokens: 1000,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
        iterations: [
          {
            type: 'message',
            model: 'claude-sonnet-5-5',
            input_tokens: 3000,
            output_tokens: 100,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 0,
          },
          {
            type: 'fallback_message',
            model: 'claude-sonnet-5',
            input_tokens: 3000,
            output_tokens: 900,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 0,
          },
        ],
      },
    });
    const result = readScanResponse(served as never);
    expect(result.model).toBe('claude-sonnet-5');
    expect(result.analysis.notes_pt).toBe(pratoFeito.notes_pt);
    const expected =
      (costUsd('claude-sonnet-5-5', { input_tokens: 3000, output_tokens: 100 }) ?? 0) +
      (costUsd('claude-sonnet-5', { input_tokens: 3000, output_tokens: 900 }) ?? 0);
    expect(result.usage.costUsd).toBeCloseTo(expected, 12);
    expect(result.usage.inputTokens).toBe(6000);
  });
});
