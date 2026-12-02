/**
 * Dados de exemplo para desenvolvimento (PLANO Fase 2): 60 dias de pesagens, diário e água.
 * Só usados pelo menu de desenvolvimento (`__DEV__`). Tudo tem id com prefixo "dev-",
 * para poder apagar sem tocar nos dados reais.
 */
import { like } from 'drizzle-orm';

import { addDays } from '@/core/age';
import type { Meal } from '@/core/meals';
import { scaleNutrients } from '@/core/portion';
import { roundTo } from '@/core/units';
import { TACO, tacoFoodId } from '@/data/taco';

import {
  logEntries,
  waterEntries,
  weightEntries,
  type NewLogEntry,
  type NewWeightEntry,
} from './schema';
import type { AppDb } from './types';

export const DEV_PREFIX = 'dev-';

/** Gerador pseudoaleatório determinístico (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cardápio de exemplo: [número na TACO, gramas típicos]. */
const MENU: Record<Meal, [number, number][][]> = {
  breakfast: [
    [
      [53, 50], // Pão, trigo, francês
      [261, 10], // Manteiga, com sal
      [471, 150], // Café, infusão 10%
    ],
    [
      [448, 170], // Iogurte, natural
      [182, 90], // Banana, prata, crua
    ],
    [
      [140, 60], // Pão, de queijo, assado
      [225, 150], // Mamão, Formosa, cru
      [471, 100],
    ],
  ],
  lunch: [
    [
      [3, 150], // Arroz, tipo 1, cozido
      [561, 100], // Feijão, carioca, cozido
      [410, 120], // Frango, peito, sem pele, grelhado
      [78, 30], // Alface, crespa, crua
      [157, 50], // Tomate, com semente, cru
    ],
    [
      [3, 150],
      [561, 100],
      [377, 110], // Carne, bovina, patinho, sem gordura, grelhado
      [110, 40], // Cenoura, crua
    ],
  ],
  snack: [
    [[222, 130]], // Maçã, Fuji, com casca, crua
    [[448, 170]],
    [
      [215, 200], // Laranja, pêra, suco
      [140, 40],
    ],
  ],
  dinner: [
    [
      [91, 150], // Batata, inglesa, cozida
      [488, 100], // Ovo, de galinha, inteiro, cozido/10minutos
      [100, 80], // Brócolis, cozido
    ],
    [
      [3, 120],
      [561, 80],
      [410, 100],
      [157, 50],
    ],
  ],
};

export interface DevData {
  weights: NewWeightEntry[];
  logs: NewLogEntry[];
  water: { id: string; date: string; ml: number; createdAt: string }[];
}

/** Gera `days` dias terminando em `today` (inclusive). Determinístico para a mesma data. */
export function buildDevData(today: string, days = 60): DevData {
  const random = rng(20261202);
  const foodsByNumber = new Map(TACO.foods.map((f) => [f.number, f]));
  const out: DevData = { weights: [], logs: [], water: [] };
  const startKg = 92;

  for (let i = 0; i < days; i++) {
    const date = addDays(today, i - (days - 1));
    const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
    // Horário LOCAL do aparelho (café às 7h, jantar às 20h), gravado em ISO/UTC como todo timestamp.
    const stamp = (h: number, m: number) => new Date(y, mo - 1, d, h, m).toISOString();

    // Pesagem em ~75% dos dias: −0,06 kg/dia com ruído de ±0,4 kg; cintura a cada 2 semanas.
    if (i === 0 || i === days - 1 || random() < 0.75) {
      const noise = (random() - 0.5) * 0.8;
      out.weights.push({
        id: `${DEV_PREFIX}w-${date}`,
        date,
        weightKg: roundTo(startKg - 0.06 * i + noise, 1),
        waistCm: i % 14 === 0 ? roundTo(104 - 0.05 * i, 1) : null,
        bodyFatPct: null,
        note: null,
        createdAt: stamp(7, 0),
      });
    }

    const meals: [Meal, number][] = [
      ['breakfast', 7],
      ['lunch', 12],
      ['snack', 16],
      ['dinner', 20],
    ];
    for (const [meal, hour] of meals) {
      if (meal === 'snack' && random() < 0.3) continue;
      const options = MENU[meal];
      const choice = options[Math.floor(random() * options.length)] ?? [];
      choice.forEach(([number, grams], k) => {
        const food = foodsByNumber.get(number);
        if (!food) throw new Error(`Alimento ${number} não está na TACO`);
        const amount = Math.round(grams * (0.85 + random() * 0.3));
        out.logs.push({
          id: `${DEV_PREFIX}l-${date}-${meal}-${k}`,
          date,
          meal,
          foodId: tacoFoodId(number),
          name: food.name,
          amount,
          unit: 'g',
          nutrients: scaleNutrients(food.per100, amount),
          source: 'taco',
          createdAt: stamp(hour, k),
          updatedAt: stamp(hour, k),
        });
      });
    }

    const cups = 4 + Math.floor(random() * 5);
    for (let c = 0; c < cups; c++) {
      out.water.push({
        id: `${DEV_PREFIX}a-${date}-${c}`,
        date,
        ml: 250,
        createdAt: stamp(8 + c * 2, 0),
      });
    }
  }
  return out;
}

/** Apaga os dados de exemplo (só as linhas com id "dev-…"). */
export function clearDevData(db: AppDb): void {
  db.transaction((tx) => {
    tx.delete(weightEntries)
      .where(like(weightEntries.id, `${DEV_PREFIX}%`))
      .run();
    tx.delete(logEntries)
      .where(like(logEntries.id, `${DEV_PREFIX}%`))
      .run();
    tx.delete(waterEntries)
      .where(like(waterEntries.id, `${DEV_PREFIX}%`))
      .run();
  });
}

/** Substitui os dados de exemplo por um novo conjunto terminando em `today`. */
export function seedDevData(db: AppDb, today: string, days = 60): DevData {
  const data = buildDevData(today, days);
  clearDevData(db);
  db.transaction((tx) => {
    for (const w of data.weights) tx.insert(weightEntries).values(w).run();
    for (const l of data.logs) tx.insert(logEntries).values(l).run();
    for (const a of data.water) tx.insert(waterEntries).values(a).run();
  });
  return data;
}
