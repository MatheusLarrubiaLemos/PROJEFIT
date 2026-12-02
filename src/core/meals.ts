/**
 * Refeições e escolha da refeição pelo horário (PLANO §7.7 e §8.3).
 */

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

/** Início ('HH:MM') de cada janela do dia. */
export interface MealWindows {
  breakfast: string;
  lunch: string;
  afternoonSnack: string;
  dinner: string;
  /** Madrugada (00:00 até o café da manhã) conta como lanche. */
  lateSnack: string;
}

export interface MealsConfig {
  snacksEnabled: boolean;
  windows: MealWindows;
}

/**
 * Padrão da §7.7: 04:00–10:29 café da manhã; 10:30–14:59 almoço; 15:00–18:29 lanche;
 * 18:30–23:59 jantar; 00:00–03:59 lanche.
 */
export const DEFAULT_MEALS_CONFIG: MealsConfig = {
  snacksEnabled: true,
  windows: {
    lateSnack: '00:00',
    breakfast: '04:00',
    lunch: '10:30',
    afternoonSnack: '15:00',
    dinner: '18:30',
  },
};

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function minutesOf(hhmm: string): number {
  const m = HHMM.exec(hhmm);
  if (!m) throw new RangeError(`Horário inválido (use HH:MM): ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

type Slot = { start: number; meal: Meal; isSnack: boolean };

function slotsOf(config: MealsConfig): Slot[] {
  const w = config.windows;
  return [
    { start: minutesOf(w.lateSnack), meal: 'snack' as const, isSnack: true },
    { start: minutesOf(w.breakfast), meal: 'breakfast' as const, isSnack: false },
    { start: minutesOf(w.lunch), meal: 'lunch' as const, isSnack: false },
    { start: minutesOf(w.afternoonSnack), meal: 'snack' as const, isSnack: true },
    { start: minutesOf(w.dinner), meal: 'dinner' as const, isSnack: false },
  ].sort((a, b) => a.start - b.start);
}

/** Minutos andando para frente no relógio de 24 h, de `from` até `to`. */
function forward(from: number, to: number): number {
  return (((to - from) % 1440) + 1440) % 1440;
}

/**
 * Refeição pelo horário local ('HH:MM'). Com "Lanches" desligado, um horário de lanche vai para a
 * refeição principal mais próxima: a que acabou de terminar ou a próxima a começar (empate → a que
 * terminou).
 */
export function mealForTime(time: string, config: MealsConfig = DEFAULT_MEALS_CONFIG): Meal {
  const minute = minutesOf(time);
  const slots = slotsOf(config);
  let idx = slots.length - 1; // antes do primeiro início: a janela vem do dia anterior
  slots.forEach((slot, i) => {
    if (slot.start <= minute) idx = i;
  });
  const current = slots[idx] as Slot;
  if (!current.isSnack || config.snacksEnabled) return current.meal;

  const at = (i: number) => slots[(i + slots.length) % slots.length] as Slot;
  // Janela principal anterior: termina no início do primeiro lanche depois dela.
  let back = idx;
  while (at(back).isSnack) back -= 1;
  const prevMain = at(back);
  const prevEnd = at(back + 1).start;
  // Próxima janela principal.
  let ahead = idx + 1;
  while (at(ahead).isSnack) ahead += 1;
  const nextMain = at(ahead);
  const sincePrev = forward(prevEnd, minute);
  const untilNext = forward(minute, nextMain.start);
  return sincePrev <= untilNext ? prevMain.meal : nextMain.meal;
}
