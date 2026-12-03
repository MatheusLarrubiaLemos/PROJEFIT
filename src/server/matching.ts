/**
 * Casamento de cada item da IA com a base (PLANO §7.6): TACO → USDA → estimativa da IA (§6.5).
 * Os nutrientes do item = valores por 100 × quantidade ÷ 100 (src/core/portion).
 */
import type { NutrientMap } from '@/core/nutrients';
import { scaleNutrients } from '@/core/portion';
import {
  createSearchIndex,
  search,
  sharesFoodWord,
  tokenize,
  type SearchDoc,
  type SearchIndex,
} from '@/core/search';
import taco from '@/data/taco.json';

import { serverUuid } from './ids';
import type { AnalysisItem } from './schemas';
import { usdaPer100, type UsdaSearch } from './usda';

export type MatchSource = 'taco' | 'usda' | 'ai';

export interface FoodMatch {
  source: MatchSource;
  /** 'taco:<n>', 'usda:<fdcId>' ou 'ai:<uuid>'. */
  foodId: string;
  name: string;
  /** Pontuação da busca local (§6.6) para a TACO; 0 para USDA e IA. */
  score: number;
  per100: NutrientMap;
}

/** Aceita a TACO a partir desta pontuação (§7.6, passo 1). */
export const TACO_ACCEPT_SCORE = 0.6;
/** Alternativas da TACO só a partir desta pontuação (abaixo disso são ruído). */
export const ALTERNATIVE_MIN_SCORE = 0.3;
export const MAX_ALTERNATIVES = 3;
/** Energia plausível por 100 g/mL (§7.4): fora disso o valor da fonte é descartado. */
export const KCAL_PER_100_RANGE = { min: 0, max: 900 } as const;

interface TacoDoc extends SearchDoc {
  per100: NutrientMap;
}

/** Índice da TACO no servidor (mesma busca do app); alimentos sem energia ficam de fora. */
export function createTacoIndex(): SearchIndex<TacoDoc> {
  return createSearchIndex(
    taco.foods
      .filter((f) => (f.per100 as NutrientMap).energy_kcal !== undefined)
      .map((f) => ({ id: `taco:${f.number}`, name: f.name, per100: f.per100 as NutrientMap })),
  );
}

/**
 * Melhores da TACO para o item: busca pelos termos "estilo TACO" e pelo nome; vale a maior nota.
 * Só entram alimentos com ao menos uma palavra do alimento em comum (não só o preparo).
 */
export function tacoCandidates(
  index: SearchIndex<TacoDoc>,
  item: Pick<AnalysisItem, 'search_terms_pt' | 'name_pt'>,
  limit = 5,
): FoodMatch[] {
  const best = new Map<string, FoodMatch>();
  for (const query of [item.search_terms_pt, item.name_pt]) {
    const queryTokens = tokenize(query);
    for (const { doc, score } of search(index, query, limit)) {
      if (!sharesFoodWord(queryTokens, tokenize(doc.name))) continue;
      const current = best.get(doc.id);
      if (!current || score > current.score) {
        best.set(doc.id, {
          source: 'taco',
          foodId: doc.id,
          name: doc.name,
          score,
          per100: doc.per100,
        });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

const plausible = (per100: NutrientMap) =>
  per100.energy_kcal !== undefined &&
  Number.isFinite(per100.energy_kcal) &&
  per100.energy_kcal >= KCAL_PER_100_RANGE.min &&
  per100.energy_kcal <= KCAL_PER_100_RANGE.max;

/** Reserva da IA (§6.5): só energia e macros; micros ficam ausentes. */
export function aiEstimate(item: Pick<AnalysisItem, 'name_pt' | 'estimate_per_100'>): FoodMatch {
  const e = item.estimate_per_100;
  return {
    source: 'ai',
    foodId: `ai:${serverUuid()}`,
    name: item.name_pt,
    score: 0,
    per100: {
      energy_kcal: e.energy_kcal,
      protein_g: e.protein_g,
      carbs_g: e.carbs_g,
      fat_g: e.fat_g,
      fiber_g: e.fiber_g,
    },
  };
}

export interface MatchedItem {
  match: FoodMatch;
  alternatives: FoodMatch[];
  nutrients: NutrientMap;
}

/**
 * TACO com pontuação ≥ 0,6; senão o primeiro resultado da USDA com energia válida; senão a
 * estimativa da IA. Falha da USDA (rede, limite) cai na estimativa sem derrubar a análise.
 * Até 3 alternativas para trocar na revisão: outras da TACO e, se não for a escolhida, a da IA.
 */
export async function matchItem(
  item: AnalysisItem,
  deps: { tacoIndex: SearchIndex<TacoDoc>; searchUsda?: UsdaSearch },
): Promise<MatchedItem> {
  const candidates = tacoCandidates(deps.tacoIndex, item);
  const ai = aiEstimate(item);
  let match: FoodMatch | undefined = candidates[0];
  if (!match || match.score < TACO_ACCEPT_SCORE) {
    match = undefined;
    if (deps.searchUsda) {
      try {
        const food = (await deps.searchUsda(item.name_en)).find((f) => plausible(usdaPer100(f)));
        if (food) {
          match = {
            source: 'usda',
            foodId: `usda:${food.fdcId}`,
            name: food.description,
            score: 0,
            per100: usdaPer100(food),
          };
        }
      } catch {
        // USDA indisponível: segue para a estimativa da IA.
      }
    }
  }
  const chosen = match ?? ai;
  const alternatives = [
    ...candidates.filter((c) => c.foodId !== chosen.foodId && c.score >= ALTERNATIVE_MIN_SCORE),
    ...(chosen.source === 'ai' ? [] : [ai]),
  ];
  // A estimativa da IA sempre cabe entre as alternativas (é a reserva do usuário).
  const trimmed =
    alternatives.length > MAX_ALTERNATIVES
      ? [...alternatives.filter((a) => a.source !== 'ai').slice(0, MAX_ALTERNATIVES - 1), ai]
      : alternatives;
  return {
    match: chosen,
    alternatives: chosen.source === 'ai' ? trimmed.slice(0, MAX_ALTERNATIVES) : trimmed,
    nutrients: scaleNutrients(chosen.per100, item.estimated_amount),
  };
}
