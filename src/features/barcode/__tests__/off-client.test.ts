import margarina from '@/core/__tests__/fixtures/off/margarina.json';
import naoEncontrado from '@/core/__tests__/fixtures/off/nao-encontrado.json';

import {
  fetchOffProduct,
  OFF_FIELDS,
  offHeaders,
  OFF_PRODUCT_URL,
  offProductUrl,
  offUserAgent,
} from '../off-client';

const EAN = '7893000394209';

function respond(status: number, body: unknown, { badJson = false } = {}) {
  return jest.fn(
    async (_url: RequestInfo | URL, _init?: RequestInit) =>
      ({
        ok: status >= 200 && status < 300,
        status,
        json: async () => {
          if (badJson) throw new SyntaxError('Unexpected token <');
          return body;
        },
      }) as Response,
  );
}

describe('cliente do Open Food Facts (§6.3)', () => {
  it('URL com os campos pedidos e User-Agent próprio', () => {
    expect(offProductUrl(EAN)).toBe(`${OFF_PRODUCT_URL}/${EAN}?fields=${OFF_FIELDS.join(',')}`);
    expect(OFF_FIELDS).toContain('nutrition_data_prepared_per');
    expect(offUserAgent('1.0.0')).toBe('ProjeFit/1.0.0');
    expect(offUserAgent('1.0.0', '  ')).toBe('ProjeFit/1.0.0');
    expect(offUserAgent('1.0.0', ' contato@exemplo.com ')).toBe(
      'ProjeFit/1.0.0 (contato@exemplo.com)',
    );
  });

  it('produto encontrado (resposta real)', async () => {
    const fetchImpl = respond(200, margarina);
    const result = await fetchOffProduct(EAN, { fetchImpl, userAgent: 'ProjeFit/teste' });
    expect(result).toMatchObject({
      kind: 'found',
      product: { product_name_pt: 'Margarina Cremosa com Sal', brands: 'Qualy' },
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(offProductUrl(EAN));
    expect(init?.headers).toEqual({ accept: 'application/json', 'user-agent': 'ProjeFit/teste' });
  });

  it('no navegador não manda User-Agent próprio (evita a consulta prévia de CORS)', () => {
    expect(offHeaders('ProjeFit/1.0.0', 'web')).toEqual({ accept: 'application/json' });
    expect(offHeaders('ProjeFit/1.0.0', 'android')).toEqual({
      accept: 'application/json',
      'user-agent': 'ProjeFit/1.0.0',
    });
  });

  it('sem User-Agent informado: nome e versão do app', async () => {
    const fetchImpl = respond(200, margarina);
    await fetchOffProduct(EAN, { fetchImpl });
    const headers = fetchImpl.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers['user-agent']).toMatch(/^ProjeFit\/\S+/);
  });

  it('não encontrado: 404 real, status 0 ou 404 sem JSON', async () => {
    expect(await fetchOffProduct(EAN, { fetchImpl: respond(404, naoEncontrado) })).toEqual({
      kind: 'not_found',
    });
    expect(
      await fetchOffProduct(EAN, { fetchImpl: respond(200, { status: 0, product: null }) }),
    ).toEqual({ kind: 'not_found' });
    expect(
      await fetchOffProduct(EAN, { fetchImpl: respond(404, null, { badJson: true }) }),
    ).toEqual({ kind: 'not_found' });
  });

  it('falhas viram códigos de erro, sem lançar', async () => {
    const error = (code: string) => ({ kind: 'error', code });
    expect(await fetchOffProduct(EAN, { fetchImpl: respond(429, {}) })).toEqual(
      error('rate_limited'),
    );
    expect(await fetchOffProduct(EAN, { fetchImpl: respond(503, {}) })).toEqual(
      error('unavailable'),
    );
    expect(
      await fetchOffProduct(EAN, { fetchImpl: respond(200, null, { badJson: true }) }),
    ).toEqual(error('unavailable'));
    // resposta fora do formato esperado
    expect(
      await fetchOffProduct(EAN, { fetchImpl: respond(200, { status: 1, product: 'x' }) }),
    ).toEqual(error('unavailable'));
    const offline = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await fetchOffProduct(EAN, { fetchImpl: offline })).toEqual(error('offline'));
  });

  it('tempo esgotado: cancela a requisição', async () => {
    const hanging = jest.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    expect(await fetchOffProduct(EAN, { fetchImpl: hanging, timeoutMs: 5 })).toEqual({
      kind: 'error',
      code: 'timeout',
    });
  });
});
