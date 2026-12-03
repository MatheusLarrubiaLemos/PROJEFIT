/**
 * @jest-environment node
 */
import { t } from '@/i18n';

import { analyzeRemote, analyzeUrl, localTimeIso, type AnalyzeBody } from '../api';
import {
  base64Bytes,
  FALLBACK_QUALITY,
  fitWithin,
  ImageTooLargeError,
  JPEG_QUALITY,
  MAX_SIDE_PX,
  prepareImage,
  TARGET_BYTES,
} from '../image';

const body: AnalyzeBody = { mode: 'text', text: 'arroz', localTime: '2026-12-03T12:30:00-03:00' };
const json = (status: number, data: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('cliente do /api/analyze', () => {
  it('URL relativa em desenvolvimento; com EXPO_PUBLIC_API_URL, absoluta', () => {
    expect(analyzeUrl('')).toBe('/api/analyze');
    expect(analyzeUrl('https://projefit.expo.app/')).toBe('https://projefit.expo.app/api/analyze');
  });

  it('hora local com o fuso do aparelho', () => {
    const iso = localTimeIso(new Date(2026, 11, 3, 12, 30, 5));
    expect(iso).toMatch(/^2026-12-03T12:30:05[+-]\d{2}:\d{2}$/);
  });

  it('envia token e aparelho nos cabeçalhos', async () => {
    let sent: Headers | undefined;
    const outcome = await analyzeRemote(body, {
      deviceId: 'aparelho-1',
      appToken: 'tk',
      fetchImpl: (async (_url: RequestInfo | URL, init?: RequestInit) => {
        sent = new Headers(init?.headers);
        return json(500, { nada: true });
      }) as typeof fetch,
    });
    expect(sent?.get('x-app-token')).toBe('tk');
    expect(sent?.get('x-device-id')).toBe('aparelho-1');
    expect(outcome).toEqual({
      ok: false,
      code: 'bad_response',
      message: t.scanner.clientErrors.bad_response,
    });
  });

  it('erro do servidor: código, mensagem e espera sugerida', async () => {
    const outcome = await analyzeRemote(body, {
      deviceId: 'a',
      fetchImpl: (async () =>
        json(
          429,
          { error: { code: 'rate_limited', messagePt: 'Muitas análises.' } },
          { 'retry-after': '42' },
        )) as typeof fetch,
    });
    expect(outcome).toEqual({
      ok: false,
      code: 'rate_limited',
      message: 'Muitas análises.',
      retryAfterSec: 42,
    });
  });

  it('sem conexão e tempo esgotado no aparelho', async () => {
    const offline = await analyzeRemote(body, {
      deviceId: 'a',
      fetchImpl: (async () => {
        throw new TypeError('Network request failed');
      }) as typeof fetch,
    });
    expect(offline).toMatchObject({ ok: false, code: 'offline' });

    const slow = await analyzeRemote(body, {
      deviceId: 'a',
      timeoutMs: 20,
      fetchImpl: ((_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new Error('abort'))),
        )) as typeof fetch,
    });
    expect(slow).toEqual({
      ok: false,
      code: 'client_timeout',
      message: t.scanner.clientErrors.client_timeout,
    });
  });

  it('resposta 200 fora do contrato é recusada', async () => {
    const outcome = await analyzeRemote(body, {
      deviceId: 'a',
      fetchImpl: (async () => json(200, { scanId: 1 })) as typeof fetch,
    });
    expect(outcome).toMatchObject({ ok: false, code: 'bad_response' });
  });
});

/** Manipulador falso: registra o que foi pedido e devolve imagens com o tamanho dado. */
function fakeManipulator(decoded: { width: number; height: number }, savedSizes: number[]) {
  const calls: string[] = [];
  const makeImage = (size: { width: number; height: number }) => ({
    ...size,
    saveAsync: async (options?: { compress?: number; base64?: boolean }) => {
      calls.push(`save:${options?.compress}`);
      const bytes = savedSizes.shift() ?? 1000;
      return {
        uri: 'file:///cache/saida.jpg',
        ...size,
        base64: 'A'.repeat(Math.ceil((bytes * 4) / 3)),
      };
    },
  });
  const manipulate = (source: unknown, options?: { maxWidth?: number; maxHeight?: number }) => {
    calls.push(
      typeof source === 'string' ? `load:${options?.maxWidth}x${options?.maxHeight}` : 'reload',
    );
    let size = typeof source === 'string' ? decoded : (source as { width: number; height: number });
    const context = {
      resize: (target: { width?: number | null; height?: number | null }) => {
        calls.push(`resize:${target.width ?? ''}x${target.height ?? ''}`);
        size = fitWithin(size.width, size.height);
        return context;
      },
      renderAsync: async () => makeImage(size),
    };
    return context;
  };
  return { manipulator: { manipulate } as never, calls };
}

describe('preparo da foto (§7.1)', () => {
  it('reduz para no máximo 1280 px no lado maior, sem ampliar', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: MAX_SIDE_PX, height: 960 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 960, height: MAX_SIDE_PX });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('decodifica já reduzida; reduz de novo só se ainda passar de 1280 px', async () => {
    const small = fakeManipulator({ width: 1008, height: 756 }, [200_000]);
    const a = await prepareImage('file:///foto.jpg', small.manipulator);
    expect(small.calls).toEqual(['load:1280x1280', `save:${JPEG_QUALITY}`]);
    expect(a).toMatchObject({ width: 1008, height: 756 });

    const big = fakeManipulator({ width: 4032, height: 3024 }, [200_000]);
    const b = await prepareImage('file:///foto.jpg', big.manipulator);
    expect(big.calls).toEqual(['load:1280x1280', 'reload', 'resize:1280x', `save:${JPEG_QUALITY}`]);
    expect(b).toMatchObject({ width: 1280, height: 960 });
    expect(b.bytes).toBe(base64Bytes(b.base64));
  });

  it('acima de 600 KB grava mais comprimida; acima do limite do servidor, desiste', async () => {
    const heavy = fakeManipulator({ width: 1280, height: 960 }, [TARGET_BYTES + 1, 400_000]);
    const ok = await prepareImage('file:///foto.jpg', heavy.manipulator);
    expect(heavy.calls.slice(-2)).toEqual([`save:${JPEG_QUALITY}`, `save:${FALLBACK_QUALITY}`]);
    expect(ok.bytes).toBeLessThanOrEqual(TARGET_BYTES);

    const huge = fakeManipulator({ width: 1280, height: 960 }, [2_000_000, 1_500_000]);
    await expect(prepareImage('file:///foto.jpg', huge.manipulator)).rejects.toBeInstanceOf(
      ImageTooLargeError,
    );
  });
});
