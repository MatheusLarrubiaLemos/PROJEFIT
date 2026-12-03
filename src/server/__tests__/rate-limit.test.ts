/**
 * @jest-environment node
 */
import { createRateLimiter, type RateRule } from '../rate-limit';

const perMinute: RateRule[] = [{ limit: 3, windowMs: 60_000 }];

describe('limite de pedidos (§7.10)', () => {
  it('janela deslizante: libera quando o pedido mais antigo sai da janela', () => {
    let clock = 0;
    const limiter = createRateLimiter(() => clock);
    const take = () => limiter.take([{ key: 'device:a', rules: perMinute }]);
    expect(take()).toEqual({ ok: true });
    clock = 10_000;
    expect(take()).toEqual({ ok: true });
    clock = 20_000;
    expect(take()).toEqual({ ok: true });
    clock = 30_000;
    // O primeiro (t = 0) sai da janela em t = 60 s → faltam 30 s.
    expect(take()).toEqual({ ok: false, retryAfterSec: 30 });
    clock = 60_001;
    expect(take()).toEqual({ ok: true });
  });

  it('pedido recusado não gasta cota; aparelhos diferentes não se afetam', () => {
    let clock = 0;
    const limiter = createRateLimiter(() => clock);
    for (let i = 0; i < 3; i += 1) limiter.take([{ key: 'device:a', rules: perMinute }]);
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.take([{ key: 'device:a', rules: perMinute }]).ok).toBe(false);
    }
    clock = 60_001;
    expect(limiter.take([{ key: 'device:a', rules: perMinute }]).ok).toBe(true);
    expect(limiter.take([{ key: 'device:b', rules: perMinute }]).ok).toBe(true);
  });

  it('confere todas as chaves: estourar o IP bloqueia mesmo com o aparelho livre', () => {
    const limiter = createRateLimiter(() => 0);
    const ipRule: RateRule[] = [{ limit: 2, windowMs: 60_000 }];
    expect(
      limiter.take([
        { key: 'device:a', rules: perMinute },
        { key: 'ip:1', rules: ipRule },
      ]).ok,
    ).toBe(true);
    expect(
      limiter.take([
        { key: 'device:b', rules: perMinute },
        { key: 'ip:1', rules: ipRule },
      ]).ok,
    ).toBe(true);
    const third = limiter.take([
      { key: 'device:c', rules: perMinute },
      { key: 'ip:1', rules: ipRule },
    ]);
    expect(third).toEqual({ ok: false, retryAfterSec: 60 });
    // O aparelho "c" não gastou nada com a recusa.
    expect(limiter.take([{ key: 'device:c', rules: perMinute }]).ok).toBe(true);
  });

  it('com duas regras, vale a mais restritiva', () => {
    let clock = 0;
    const limiter = createRateLimiter(() => clock);
    const rules: RateRule[] = [
      { limit: 2, windowMs: 1000 },
      { limit: 3, windowMs: 10_000 },
    ];
    const take = () => limiter.take([{ key: 'k', rules }]);
    expect(take().ok).toBe(true);
    clock = 100;
    expect(take().ok).toBe(true);
    clock = 200;
    expect(take()).toEqual({ ok: false, retryAfterSec: 1 });
    clock = 1500;
    expect(take().ok).toBe(true);
    clock = 2000;
    // Três na janela de 10 s: o primeiro (t = 0) sai em t = 10 s.
    expect(take()).toEqual({ ok: false, retryAfterSec: 8 });
  });
});
