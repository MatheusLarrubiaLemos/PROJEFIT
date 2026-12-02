import { DEFAULT_MEALS_CONFIG, mealForTime, MEALS, minutesOf } from '../meals';

describe('refeição pelo horário (§7.7)', () => {
  it('janelas padrão', () => {
    const cases: [string, string][] = [
      ['00:00', 'snack'],
      ['03:59', 'snack'],
      ['04:00', 'breakfast'],
      ['10:29', 'breakfast'],
      ['10:30', 'lunch'],
      ['14:59', 'lunch'],
      ['15:00', 'snack'],
      ['18:29', 'snack'],
      ['18:30', 'dinner'],
      ['23:59', 'dinner'],
    ];
    for (const [time, meal] of cases) expect(mealForTime(time)).toBe(meal);
    expect(MEALS).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
  });

  it('com "Lanches" desligado, usa a refeição principal mais próxima', () => {
    const noSnacks = { ...DEFAULT_MEALS_CONFIG, snacksEnabled: false };
    expect(mealForTime('15:10', noSnacks)).toBe('lunch'); // almoço acabou há 10 min; jantar em 3h20
    expect(mealForTime('18:00', noSnacks)).toBe('dinner'); // jantar em 30 min
    expect(mealForTime('16:45', noSnacks)).toBe('lunch'); // empate (1h45 × 1h45) → o que terminou
    expect(mealForTime('03:00', noSnacks)).toBe('breakfast'); // café em 1 h; jantar acabou há 3 h
    expect(mealForTime('01:00', noSnacks)).toBe('dinner');
    expect(mealForTime('12:00', noSnacks)).toBe('lunch'); // fora de lanche: igual ao padrão
  });

  it('janelas personalizadas', () => {
    const custom = {
      snacksEnabled: true,
      windows: {
        lateSnack: '00:00',
        breakfast: '06:00',
        lunch: '12:00',
        afternoonSnack: '16:00',
        dinner: '20:00',
      },
    };
    expect(mealForTime('05:30', custom)).toBe('snack');
    expect(mealForTime('11:59', custom)).toBe('breakfast');
    expect(mealForTime('19:59', custom)).toBe('snack');
  });

  it('janelas que não começam à meia-noite: madrugada vem da janela anterior', () => {
    const noMidnight = {
      snacksEnabled: true,
      windows: {
        lateSnack: '01:00',
        breakfast: '05:00',
        lunch: '11:00',
        afternoonSnack: '15:00',
        dinner: '19:00',
      },
    };
    expect(mealForTime('00:30', noMidnight)).toBe('dinner');
  });

  it('lanches seguidos (lanche da tarde depois do jantar) com "Lanches" desligado', () => {
    const late = {
      snacksEnabled: false,
      windows: {
        lateSnack: '00:00',
        breakfast: '06:00',
        lunch: '11:00',
        dinner: '17:00',
        afternoonSnack: '21:00',
      },
    };
    expect(mealForTime('01:00', late)).toBe('dinner'); // jantar terminou 21:00 (4 h) × café em 5 h
    expect(mealForTime('05:00', late)).toBe('breakfast');
    expect(mealForTime('21:30', late)).toBe('dinner'); // próximo principal pula dois lanches
  });

  it('horário inválido', () => {
    expect(() => minutesOf('25:00')).toThrow('Horário inválido');
    expect(() => mealForTime('7h')).toThrow(RangeError);
  });
});
