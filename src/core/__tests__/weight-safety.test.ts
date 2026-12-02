import { addDays } from '../age';
import { computeDailyTargets, type ProfileInput } from '../daily-targets';
import {
  checkTargetWeight,
  effectiveGoal,
  goalAvailability,
  MIN_AGE_YEARS,
  rapidLossAlert,
  RAPID_LOSS_PCT_PER_WEEK,
} from '../safety';
import {
  dailyAverages,
  FORECAST_MAX_WEEKS,
  goalForecast,
  trendAt,
  trendSeries,
  weeklyRateKg,
  weightStats,
  type TrendPoint,
} from '../weight-trend';

const D0 = '2026-01-01';
const day = (n: number) => addDays(D0, n);
const point = (n: number, trendKg: number): TrendPoint => ({
  date: day(n),
  weightKg: trendKg,
  trendKg,
});

describe('médias do dia e tendência', () => {
  it('várias pesagens no mesmo dia viram a média; ordem por data', () => {
    expect(
      dailyAverages([
        { date: day(2), weightKg: 80 },
        { date: day(0), weightKg: 81 },
        { date: day(2), weightKg: 81 },
      ]),
    ).toEqual([
      { date: day(0), weightKg: 81 },
      { date: day(2), weightKg: 80.5 },
    ]);
    expect(trendSeries([])).toEqual([]);
    expect(() => dailyAverages([{ date: 'ontem', weightKg: 80 }])).toThrow(RangeError);
    expect(() => dailyAverages([{ date: day(0), weightKg: 0 }])).toThrow(RangeError);
  });

  it('tendência em uma data = a da última pesagem até ela', () => {
    const s = [point(0, 90), point(5, 89)];
    expect(trendAt(s, day(-1))).toBeNull();
    expect(trendAt(s, day(0))).toBe(90);
    expect(trendAt(s, day(4))).toBe(90);
    expect(trendAt(s, day(30))).toBe(89);
  });
});

describe('ritmo semanal (mínimos quadrados, 28 dias)', () => {
  it('reta perfeita de −0,1 kg/dia → −0,7 kg/semana', () => {
    const s = [0, 3, 7, 10, 14, 20, 27].map((n) => point(n, 90 - 0.1 * n));
    expect(weeklyRateKg(s)).toBeCloseTo(-0.7, 9);
  });

  it('usa só os últimos 28 dias até a referência', () => {
    const old = [0, 2, 4].map((n) => point(n, 100)); // fora da janela
    const recent = [40, 45, 50, 55].map((n) => point(n, 95 - 0.2 * (n - 40)));
    expect(weeklyRateKg([...old, ...recent])).toBeCloseTo(-1.4, 9);
    expect(weeklyRateKg([...old, ...recent], day(10))).toBeNull(); // só 3 pesagens até lá
  });

  it('exige ≥ 4 pesagens cobrindo ≥ 10 dias', () => {
    expect(weeklyRateKg([])).toBeNull();
    expect(weeklyRateKg([0, 3, 6].map((n) => point(n, 90)))).toBeNull();
    expect(weeklyRateKg([0, 3, 6, 9].map((n) => point(n, 90 - n)))).toBeNull();
    expect(weeklyRateKg([0, 3, 6, 10].map((n) => point(n, 90)))).toBeCloseTo(0, 12);
  });
});

describe('previsão da meta', () => {
  it('semanas = (tendência − meta) / |ritmo|, com data', () => {
    expect(goalForecast({ trendKg: 85, targetKg: 80, weeklyRateKg: -0.5, fromDate: D0 })).toEqual({
      status: 'ok',
      weeks: 10,
      date: day(70),
    });
  });

  it('meta atingida, sem ritmo, sem perda e acima de 104 semanas', () => {
    const base = { targetKg: 80, fromDate: D0 };
    expect(goalForecast({ ...base, trendKg: 80, weeklyRateKg: -0.5 })).toEqual({
      status: 'reached',
    });
    expect(goalForecast({ ...base, trendKg: 85, weeklyRateKg: null })).toEqual({
      status: 'no_rate',
    });
    expect(goalForecast({ ...base, trendKg: 85, weeklyRateKg: 0 })).toEqual({
      status: 'not_losing',
    });
    expect(goalForecast({ ...base, trendKg: 85, weeklyRateKg: 0.2 })).toEqual({
      status: 'not_losing',
    });
    const far = goalForecast({ ...base, trendKg: 90, weeklyRateKg: -0.05 });
    expect(far).toEqual({ status: 'unreliable', weeks: expect.closeTo(200, 9) });
    expect(FORECAST_MAX_WEEKS).toBe(104);
  });
});

describe('estatísticas do Progresso', () => {
  const entries = Array.from({ length: 31 }, (_, n) => ({ date: day(n), weightKg: 90 - 0.1 * n }));

  it('inicial, atual, perdido, % da meta, variações, ritmo e IMC', () => {
    const s = weightStats(entries, { heightCm: 180, targetKg: 80 });
    expect(s).not.toBeNull();
    if (!s) return;
    expect(s.startKg).toBe(90);
    expect(s.currentKg).toBeCloseTo(87, 9);
    expect(s.totalLostKg).toBeCloseTo(3, 9);
    expect(s.goalProgressPct).toBeCloseTo(30, 9);
    const series = trendSeries(entries);
    expect(s.trendKg).toBeCloseTo(series[30]?.trendKg ?? 0, 9);
    expect(s.change7dKg).toBeCloseTo((series[30]?.trendKg ?? 0) - (series[23]?.trendKg ?? 0), 9);
    expect(s.change30dKg).toBeCloseTo((series[30]?.trendKg ?? 0) - 90, 9);
    expect(s.weeklyRateKg).not.toBeNull();
    expect(s.bmiClass.cls).toBe('overweight');
  });

  it('sem histórico suficiente e sem meta', () => {
    expect(weightStats([], { heightCm: 180 })).toBeNull();
    const s = weightStats(entries.slice(0, 3), { heightCm: 180 });
    expect(s?.goalProgressPct).toBeNull();
    expect(s?.change7dKg).toBeNull();
    expect(s?.weeklyRateKg).toBeNull();
  });

  it('na data asOf, só entram as pesagens até ela', () => {
    const s = weightStats(entries, { heightCm: 180, asOf: day(10) });
    expect(s?.currentKg).toBeCloseTo(89, 9);
    expect(s?.trendKg).toBeCloseTo(trendSeries(entries)[10]?.trendKg ?? 0, 9);
    expect(s?.change7dKg).not.toBeNull();
    expect(weightStats(entries, { heightCm: 180, asOf: day(-1) })).toBeNull();
    // asOf depois da última pesagem: usa a última tendência
    const later = weightStats(entries, { heightCm: 180, asOf: day(45) });
    expect(later?.trendKg).toBeCloseTo(trendSeries(entries)[30]?.trendKg ?? 0, 9);
    expect(later?.weeklyRateKg).not.toBeNull();
  });

  it('variação de 7/30 dias não usa uma base velha demais', () => {
    const gap = [
      { date: day(0), weightKg: 100 },
      { date: day(53), weightKg: 95 },
      { date: day(60), weightKg: 92 },
    ];
    const s = weightStats(gap, { heightCm: 180 });
    expect(s?.change7dKg).not.toBeNull(); // pesagem exatamente 7 dias antes
    expect(s?.change30dKg).toBeNull(); // a base de 30 dias seria de 60 dias atrás
    // base de 7 dias = dia 55: a última pesagem até lá (dia 53) tem 2 dias → aceita (≤ 3)
    expect(weightStats(gap, { heightCm: 180, asOf: day(62) })?.change7dKg).not.toBeNull();
    // base = dia 57: a última pesagem (dia 53) tem 4 dias → recusada
    expect(weightStats(gap, { heightCm: 180, asOf: day(64) })?.change7dKg).toBeNull();
  });

  it('% da meta fica entre 0 e 100', () => {
    const gained = [
      { date: day(0), weightKg: 90 },
      { date: day(5), weightKg: 92 },
    ];
    expect(weightStats(gained, { heightCm: 180, targetKg: 80 })?.goalProgressPct).toBe(0);
    const passed = [
      { date: day(0), weightKg: 90 },
      { date: day(5), weightKg: 78 },
    ];
    expect(weightStats(passed, { heightCm: 180, targetKg: 80 })?.goalProgressPct).toBe(100);
    expect(weightStats(passed, { heightCm: 180, targetKg: 95 })?.goalProgressPct).toBeNull();
  });
});

describe('proteções de saúde', () => {
  it('idade mínima 18', () => {
    expect(MIN_AGE_YEARS).toBe(18);
  });

  it('gestante/lactante: só manter', () => {
    const a = goalAvailability({ bmi: 30, pregnantOrLactating: true });
    expect(a).toEqual({
      lose: false,
      maintain: true,
      loseBlockedBy: 'pregnant_or_lactating',
      alreadyHealthyNotice: false,
    });
    expect(effectiveGoal('lose', a)).toBe('maintain');
    expect(effectiveGoal('maintain', a)).toBe('maintain');
  });

  it('acima do peso: emagrecer sem aviso; na faixa: com aviso', () => {
    const over = goalAvailability({ bmi: 27, pregnantOrLactating: false });
    expect(over.lose).toBe(true);
    expect(over.alreadyHealthyNotice).toBe(false);
    expect(effectiveGoal('lose', over)).toBe('lose');
    expect(goalAvailability({ bmi: 18.5, pregnantOrLactating: false }).alreadyHealthyNotice).toBe(
      true,
    );
    expect(goalAvailability({ bmi: 24.99, pregnantOrLactating: false }).alreadyHealthyNotice).toBe(
      true,
    );
  });

  it('peso-meta: aviso abaixo de IMC 20 e precisa ser menor que o atual', () => {
    const low = checkTargetWeight({ targetKg: 62, heightCm: 180, currentKg: 90 });
    expect(low).toMatchObject({ ok: true, error: null, lowBmiWarning: true });
    const fine = checkTargetWeight({ targetKg: 75, heightCm: 180, currentKg: 90 });
    expect(fine).toMatchObject({ ok: true, lowBmiWarning: false });
    // o mínimo mostrado (60,0 kg) é o mesmo usado no bloqueio
    expect(checkTargetWeight({ targetKg: 59.95, heightCm: 180, currentKg: 90 }).error).toBe(
      'below_min_bmi',
    );
    const notBelow = checkTargetWeight({ targetKg: 90, heightCm: 180, currentKg: 90 });
    expect(notBelow).toMatchObject({ ok: false, error: 'not_below_current', lowBmiWarning: false });
  });

  it('alerta pelo peso real: perda de 2%/semana por 2 semanas, depois de um período estável', () => {
    // 100 kg estável por 7 dias, depois −2% por semana em linha reta por 14 dias.
    const entries = Array.from({ length: 22 }, (_, n) => ({
      date: day(n),
      weightKg: n <= 7 ? 100 : 100 * (1 - (0.02 * (n - 7)) / 7),
    }));
    expect(rapidLossAlert(entries)).toBe(true);
    // sem as duas semanas acima de 1,5%, não alerta
    expect(rapidLossAlert(entries, day(14))).toBe(false);
  });

  it('base antiga não conta como semana: pesagens em −60, −7 e 0 dias não alertam', () => {
    expect(
      rapidLossAlert([
        { date: day(0), weightKg: 100 },
        { date: day(53), weightKg: 95 },
        { date: day(60), weightKg: 92 },
      ]),
    ).toBe(false);
  });

  it('alerta de perda rápida: > 1,5% por semana, 2 semanas seguidas', () => {
    expect(RAPID_LOSS_PCT_PER_WEEK).toBe(1.5);
    expect(rapidLossAlert([point(0, 100), point(7, 98), point(14, 96)])).toBe(true);
    expect(rapidLossAlert([point(0, 100), point(7, 98), point(14, 97)])).toBe(false);
    expect(rapidLossAlert([point(0, 100), point(7, 99), point(14, 97)])).toBe(false);
    expect(rapidLossAlert([point(7, 98), point(14, 96)])).toBe(false); // menos de 14 dias
    expect(rapidLossAlert([])).toBe(false);
    expect(rapidLossAlert([point(0, 100), point(7, 98), point(14, 96)], day(40))).toBe(false);
  });
});

describe('metas completas (daily-targets)', () => {
  const profile: ProfileInput = {
    sex: 'female',
    birthDate: '1990-05-10',
    heightCm: 165,
    activityLevel: 'active',
    goal: 'lose',
    targetWeightKg: 65,
    weeklyRateKg: 0.5,
    energyMethod: 'eer2023',
    macroPreset: 'custom',
    customMacros: { proteinPct: 30, carbsPct: 40, fatPct: 30 },
    pregnantOrLactating: false,
    maintenanceOverrideKcal: null,
    waterGoalMl: 2500,
  };

  it('peso-meta atingido: passa a manter e sinaliza', () => {
    const t = computeDailyTargets(profile, 64.5, '2026-12-02');
    expect(t.goal.targetReached).toBe(true);
    expect(t.goal.effective).toBe('maintain');
    expect(t.calories.flags.maintenanceOnly).toBe(true);
    const notYet = computeDailyTargets(profile, 66, '2026-12-02');
    expect(notYet.goal.targetReached).toBe(false);
    expect(notYet.goal.effective).toBe('lose');
    const noTarget = computeDailyTargets({ ...profile, targetWeightKg: null }, 60, '2026-12-02');
    expect(noTarget.goal.targetReached).toBe(false);
  });

  it('usa a divisão personalizada (com avisos), a meta de água do usuário e a calibração', () => {
    const t = computeDailyTargets(profile, 80, '2026-12-02');
    expect(t.ageYears).toBe(36);
    expect(t.macroWarnings).toEqual(['carbs_outside_amdr']);
    expect(t.waterMl).toBe(2500);
    expect(t.potassiumMg).toBe(2600);
    expect(t.upperLimits.length).toBeGreaterThan(0);
    expect(t.bmi.showElderlyNote).toBe(false);
    const calibrated = computeDailyTargets(
      { ...profile, maintenanceOverrideKcal: 2300 },
      80,
      '2026-12-02',
    );
    expect(calibrated.maintenance).toEqual({ kcal: 2300, source: 'override' });
    expect(calibrated.calories.kcal).toBe(1750);
  });
});
