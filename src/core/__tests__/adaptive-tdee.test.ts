/**
 * Calibração automática do gasto (§5.7), com contas à mão.
 * Hoje = 03/12/2026. Sem marcar hoje, a janela termina ontem (02/12): 28 dias = 05/11 a 02/12.
 */
import { addDays } from '../age';
import { adaptiveEndDate, adaptiveMaintenance, type AdaptiveInput } from '../adaptive-tdee';
import type { IsoDate } from '../types';

const TODAY = '2026-12-03';
const YESTERDAY = '2026-12-02';

/** Dias completos de `from` a `to`, todos com `kcal`. */
function completeDays(from: IsoDate, to: IsoDate, kcal: number) {
  const out: { date: IsoDate; kcal: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, kcal });
  return out;
}

/** Uma pesagem por semana, sempre no mesmo peso, mais a de ontem: 6 dias distintos. */
const STEADY = [
  '2026-11-05',
  '2026-11-12',
  '2026-11-19',
  '2026-11-26',
  '2026-12-01',
  YESTERDAY,
].map((date) => ({ date, weightKg: 80 }));

const base = (over: Partial<AdaptiveInput> = {}): AdaptiveInput => ({
  completeDays: completeDays('2026-11-05', YESTERDAY, 2000),
  weights: STEADY,
  formulaKcal: 2300,
  today: TODAY,
  ...over,
});

describe('adaptiveEndDate', () => {
  it('hoje, se já marcado como completo; senão ontem', () => {
    expect(adaptiveEndDate(TODAY, true)).toBe(TODAY);
    expect(adaptiveEndDate(TODAY, false)).toBe(YESTERDAY);
  });
});

describe('adaptiveMaintenance (§5.7)', () => {
  it('peso estável: o gasto é a média do que foi comido', () => {
    const r = adaptiveMaintenance(base());
    expect(r).toMatchObject({
      status: 'ok',
      observedKcal: 2000,
      suggestedKcal: 2000,
      clamped: null,
      meanIntakeKcal: 2000,
      trendChangeKg: 0,
      trendDays: 27, // 05/11 → 02/12
      window: { from: '2026-11-05', to: YESTERDAY, days: 28, completeDays: 28, weighings: 6 },
    });
  });

  it('perdendo peso: soma o déficit que a balança mostrou', () => {
    // Pesagens diárias de 27/11 a 02/12 (α = 0,1 por dia):
    // 80 → 80 + 0,1 × (79 − 80) = 79,9 → 79,81 → 79,729 → 79,6561 → 79,59049.
    // Δ = −0,40951 kg em 5 dias → 0,40951 × 7700 / 5 = 630,6454 kcal/dia.
    // Gasto = 1.800 + 630,6454 = 2.430,6454 → 2.430 (de 10 em 10).
    const weights = [
      { date: '2026-11-27', weightKg: 80 },
      ...['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', YESTERDAY].map((date) => ({
        date,
        weightKg: 79,
      })),
    ];
    const r = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-05', YESTERDAY, 1800), weights }),
    );
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.trendChangeKg).toBeCloseTo(-0.40951, 9);
    expect(r.trendDays).toBe(5);
    expect(r.observedKcal).toBeCloseTo(2430.6454, 6);
    expect(r.suggestedKcal).toBe(2430);
  });

  it('limita a ±25% da fórmula, sem o arredondamento sair da faixa', () => {
    // fórmula 2.300: faixa 1.725–2.875 → 1.730–2.870 de 10 em 10
    const high = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-05', YESTERDAY, 3500) }),
    );
    expect(high).toMatchObject({ status: 'ok', clamped: 'high', suggestedKcal: 2870 });
    const low = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-05', YESTERDAY, 1000) }),
    );
    expect(low).toMatchObject({ status: 'ok', clamped: 'low', suggestedKcal: 1730 });
    // no limite exato não corta, mas também não arredonda para fora: 2.875 → 2.870
    const edge = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-05', YESTERDAY, 2875) }),
    );
    expect(edge).toMatchObject({ status: 'ok', clamped: null, suggestedKcal: 2870 });
  });

  it('a média usa só os dias completos da janela', () => {
    const days = [
      ...completeDays('2026-10-01', '2026-10-20', 5000), // fora da janela
      ...completeDays('2026-11-05', '2026-11-18', 1800),
      ...completeDays('2026-11-19', YESTERDAY, 2200),
    ];
    const r = adaptiveMaintenance(base({ completeDays: days }));
    // 14 dias × 1.800 + 14 × 2.200 → média 2.000
    expect(r).toMatchObject({ status: 'ok', meanIntakeKcal: 2000, suggestedKcal: 2000 });
  });

  it('escolhe a janela mais longa com ≥ 80% dos dias completos', () => {
    // Só os últimos 21 dias completos (12/11 a 02/12):
    // 28 → 21/28 = 75%; 27 → 77,8%; 26 → 21/26 = 80,8% ✓ (de 07/11 a 02/12)
    const weights = [
      '2026-11-12',
      '2026-11-19',
      '2026-11-26',
      '2026-11-29',
      '2026-12-01',
      YESTERDAY,
    ].map((date) => ({ date, weightKg: 80 }));
    const r = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-12', YESTERDAY, 2000), weights }),
    );
    expect(r).toMatchObject({
      status: 'ok',
      window: { from: '2026-11-07', days: 26, completeDays: 21, weighings: 6 },
    });
  });

  it('hoje marcado como completo entra na janela', () => {
    const r = adaptiveMaintenance(
      base({
        completeDays: completeDays('2026-11-06', TODAY, 2000),
        weights: [...STEADY, { date: TODAY, weightKg: 80 }],
      }),
    );
    expect(r).toMatchObject({ status: 'ok', window: { from: '2026-11-06', to: TODAY, days: 28 } });
  });

  it('insuficiente: poucos dias completos ou poucas pesagens', () => {
    const fewDays = adaptiveMaintenance(
      base({ completeDays: completeDays('2026-11-20', YESTERDAY, 2000) }),
    );
    expect(fewDays).toEqual({
      status: 'insufficient',
      window: { from: '2026-11-05', to: YESTERDAY, days: 28, completeDays: 13, weighings: 6 },
    });
    // 6 pesagens, mas só 5 dias distintos (duas no mesmo dia viram a média do dia)
    const sameDay = [...STEADY.slice(0, 5), { date: '2026-12-01', weightKg: 79 }];
    expect(adaptiveMaintenance(base({ weights: sameDay }))).toMatchObject({
      status: 'insufficient',
      window: { weighings: 5 },
    });
    expect(adaptiveMaintenance(base({ completeDays: [], weights: [] }))).toMatchObject({
      status: 'insufficient',
      window: { completeDays: 0, weighings: 0 },
    });
  });

  it('valida a fórmula', () => {
    expect(() => adaptiveMaintenance(base({ formulaKcal: 0 }))).toThrow();
  });
});
