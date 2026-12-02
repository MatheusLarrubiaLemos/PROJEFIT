import {
  adherence,
  averageLoggedKcal,
  averageMacros,
  caloriesByDay,
  seriesInRange,
  WEIGHT_RANGE_DAYS,
} from '../progress';
import { trendSeries } from '../weight-trend';

describe('calorias por dia (§8.6 CalorieBars)', () => {
  const entries = [
    { date: '2026-11-30', nutrients: { energy_kcal: 500 } },
    { date: '2026-11-30', nutrients: { energy_kcal: 700 } },
    { date: '2026-12-02', nutrients: { energy_kcal: 1800 } },
    { date: '2026-12-02', nutrients: {} }, // kcal desconhecida: não soma, mas o dia conta
    { date: '2026-11-01', nutrients: { energy_kcal: 999 } }, // fora do período
  ];

  it('todos os dias do período, com zero e "sem registro" onde não há nada', () => {
    expect(caloriesByDay(entries, '2026-11-29', '2026-12-02')).toEqual([
      { date: '2026-11-29', kcal: 0, logged: false },
      { date: '2026-11-30', kcal: 1200, logged: true },
      { date: '2026-12-01', kcal: 0, logged: false },
      { date: '2026-12-02', kcal: 1800, logged: true },
    ]);
    expect(() => caloriesByDay(entries, '2026-12-02', '2026-12-01')).toThrow(RangeError);
  });

  it('aderência: dias registrados no período', () => {
    expect(adherence(caloriesByDay(entries, '2026-11-26', '2026-12-02'))).toEqual({
      logged: 2,
      total: 7,
    });
  });

  it('média de kcal só dos dias registrados', () => {
    // (1.200 + 1.800) / 2 dias registrados; os 5 dias vazios não entram
    expect(averageLoggedKcal(caloriesByDay(entries, '2026-11-26', '2026-12-02'))).toBe(1500);
    expect(averageLoggedKcal(caloriesByDay([], '2026-11-26', '2026-12-02'))).toBe(0);
  });
});

describe('pizza da média semanal (§8.6)', () => {
  it('média por dia registrado; dias vazios não puxam para baixo', () => {
    const avg = averageMacros([
      { date: '2026-12-01', nutrients: { protein_g: 100, carbs_g: 200, fat_g: 50 } },
      { date: '2026-12-02', nutrients: { protein_g: 60, carbs_g: 100 } }, // gordura desconhecida
      { date: '2026-12-02', nutrients: { fat_g: 30, alcohol_g: 14 } },
    ]);
    expect(avg.days).toBe(2);
    expect(avg.grams).toEqual({ protein: 80, carbs: 150, fat: 40, alcohol: 7 });
    // energia: P 320 + C 600 + G 360 + álcool 49 = 1.329 kcal
    expect(avg.totalKcal).toBeCloseTo(1329, 9);
    expect(avg.pct.carbs).toBeCloseTo((600 / 1329) * 100, 9);
  });

  it('sem registros: tudo zero', () => {
    const avg = averageMacros([]);
    expect(avg.days).toBe(0);
    expect(avg.totalKcal).toBe(0);
    expect(avg.grams.protein).toBe(0);
  });
});

describe('período do gráfico de peso', () => {
  const series = trendSeries([
    { date: '2026-01-01', weightKg: 95 },
    { date: '2026-10-01', weightKg: 92 },
    { date: '2026-11-10', weightKg: 91 },
    { date: '2026-12-02', weightKg: 90 },
  ]);

  it('recorta depois de calcular a tendência sobre tudo', () => {
    const month = seriesInRange(series, '1M', '2026-12-02');
    expect(month.map((p) => p.date)).toEqual(['2026-11-10', '2026-12-02']);
    // a tendência do 1º ponto do mês herda o histórico (não recomeça em 91)
    expect(month[0]?.trendKg).not.toBe(91);
    expect(seriesInRange(series, '3M', '2026-12-02').map((p) => p.date)).toEqual([
      '2026-10-01',
      '2026-11-10',
      '2026-12-02',
    ]);
    expect(seriesInRange(series, 'all', '2026-12-02')).toHaveLength(4);
    expect(WEIGHT_RANGE_DAYS['1A']).toBe(365);
  });
});
