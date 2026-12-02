import { DEFAULT_MEALS_CONFIG } from '@/core/meals';

import { parseDiaryTarget } from '../params';

const at = (h: number, m = 0) => new Date(2026, 11, 2, h, m);

describe('destino vindo da rota', () => {
  it('data e refeição válidas são usadas como vieram', () => {
    expect(parseDiaryTarget({ date: '2026-11-30', meal: 'dinner' }, at(8))).toEqual({
      date: '2026-11-30',
      meal: 'dinner',
    });
    expect(parseDiaryTarget({ date: ['2026-11-29'], meal: ['lunch'] }, at(8))).toEqual({
      date: '2026-11-29',
      meal: 'lunch',
    });
  });

  it('sem data ou com data inválida: hoje; sem refeição: a do horário (§7.7)', () => {
    expect(parseDiaryTarget({}, at(8))).toEqual({ date: '2026-12-02', meal: 'breakfast' });
    expect(parseDiaryTarget({ date: '2026-02-30', meal: 'brunch' }, at(12, 30))).toEqual({
      date: '2026-12-02',
      meal: 'lunch',
    });
    expect(parseDiaryTarget({}, at(16))).toEqual({ date: '2026-12-02', meal: 'snack' });
    const noSnacks = { ...DEFAULT_MEALS_CONFIG, snacksEnabled: false };
    expect(parseDiaryTarget({}, at(15, 10), noSnacks).meal).toBe('lunch');
  });
});
