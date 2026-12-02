import { TACO, tacoFoodId, type TacoData } from '@/data/taco';

import { nowIso } from './ids';
import { getSetting, setSetting } from './repositories/settings';
import { and, eq, notInArray } from 'drizzle-orm';

import { foods } from './schema';
import type { AppDb } from './types';

export const TACO_VERSION_KEY = 'taco_data_version';

export interface SeedTacoResult {
  status: 'up_to_date' | 'seeded';
  count: number;
}

/**
 * Carrega a TACO na tabela `foods` no primeiro uso (ou quando a versão dos dados mudar), numa
 * única transação. Favoritos e "usado por último" já marcados pelo usuário são preservados;
 * itens que saíram dos dados são removidos.
 */
export function seedTaco(db: AppDb, data: TacoData = TACO): SeedTacoResult {
  if (getSetting<string>(db, TACO_VERSION_KEY) === data.meta.dataVersion) {
    return { status: 'up_to_date', count: data.foods.length };
  }
  const now = nowIso();
  db.transaction((tx) => {
    for (const food of data.foods) {
      const values = {
        id: tacoFoodId(food.number),
        source: 'taco' as const,
        sourceId: String(food.number),
        name: food.name,
        category: food.category,
        basis: 'g' as const,
        per100: food.per100,
        servings: [],
      };
      tx.insert(foods)
        .values({ ...values, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: foods.id,
          set: {
            name: values.name,
            category: values.category,
            per100: values.per100,
            updatedAt: now,
          },
        })
        .run();
    }
    // Itens da TACO que não existem mais nos dados novos saem da tabela (o diário guarda cópias).
    const ids = data.foods.map((f) => tacoFoodId(f.number));
    tx.delete(foods)
      .where(and(eq(foods.source, 'taco'), notInArray(foods.id, ids)))
      .run();
    setSetting(tx, TACO_VERSION_KEY, data.meta.dataVersion);
  });
  return { status: 'seeded', count: data.foods.length };
}
