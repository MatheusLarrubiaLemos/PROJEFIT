/**
 * @jest-environment node
 */
import fixture from './fixtures/usda-quinoa.json';

import {
  ALTERNATIVE_MIN_SCORE,
  createTacoIndex,
  matchItem,
  MAX_ALTERNATIVES,
  TACO_ACCEPT_SCORE,
  tacoCandidates,
} from '../matching';
import type { AnalysisItem } from '../schemas';
import type { UsdaFood } from '../usda';

const tacoIndex = createTacoIndex();

const item = (over: Partial<AnalysisItem>): AnalysisItem => ({
  name_pt: 'Arroz branco cozido',
  name_en: 'rice, white, cooked',
  search_terms_pt: 'arroz tipo 1 cozido',
  preparation: 'cozido',
  is_beverage: false,
  estimated_amount: 150,
  portion_description: '4 colheres de sopa',
  confidence: 'alta',
  estimate_per_100: { energy_kcal: 130, protein_g: 2.5, carbs_g: 28, fat_g: 0.3, fiber_g: 0.5 },
  ...over,
});

const usda = (foods: unknown[]) => async () => foods as UsdaFood[];

describe('casamento com a base (§7.6)', () => {
  it('TACO com pontuação ≥ 0,6 é aceita; nutrientes = por 100 × quantidade ÷ 100', async () => {
    const result = await matchItem(item({}), { tacoIndex, searchUsda: usda([]) });
    expect(result.match).toMatchObject({ source: 'taco', name: 'Arroz, tipo 1, cozido' });
    expect(result.match.score).toBeGreaterThanOrEqual(TACO_ACCEPT_SCORE);
    // TACO: arroz tipo 1 cozido 128 kcal/100 g → 150 g = 192 kcal
    expect(result.nutrients.energy_kcal).toBeCloseTo(192, 9);
    expect(result.alternatives.length).toBeLessThanOrEqual(MAX_ALTERNATIVES);
    expect(result.alternatives.some((a) => a.source === 'ai')).toBe(true);
    for (const alt of result.alternatives.filter((a) => a.source === 'taco')) {
      expect(alt.score).toBeGreaterThanOrEqual(ALTERNATIVE_MIN_SCORE);
      expect(alt.foodId).not.toBe(result.match.foodId);
    }
  });

  it('sem TACO boa: primeiro resultado da USDA com energia válida (resposta real)', async () => {
    const quinoa = item({
      name_pt: 'Quinoa cozida',
      name_en: 'quinoa, cooked',
      search_terms_pt: 'quinoa cozida',
      estimated_amount: 100,
    });
    const result = await matchItem(quinoa, { tacoIndex, searchUsda: usda(fixture.foods) });
    expect(result.match).toMatchObject({
      source: 'usda',
      foodId: 'usda:168917',
      name: 'Quinoa, cooked',
    });
    expect(result.nutrients.energy_kcal).toBe(120);
    expect(result.alternatives.at(-1)?.source).toBe('ai');
  });

  it('nem TACO nem USDA (ou USDA fora do ar): estimativa da IA, só energia e macros', async () => {
    const sauce = item({
      name_pt: 'Molho especial da casa',
      name_en: 'house special sauce',
      search_terms_pt: 'molho especial da casa',
      estimated_amount: 30,
      estimate_per_100: { energy_kcal: 200, protein_g: 1, carbs_g: 10, fat_g: 17, fiber_g: 0 },
    });
    const viaEmpty = await matchItem(sauce, { tacoIndex, searchUsda: usda([]) });
    expect(viaEmpty.match.source).toBe('ai');
    expect(viaEmpty.match.foodId).toMatch(/^ai:/);
    expect(viaEmpty.nutrients).toEqual({
      energy_kcal: 60,
      protein_g: 0.3,
      carbs_g: 3,
      fat_g: 5.1,
      fiber_g: 0,
    });
    const failing = async () => {
      throw new Error('USDA 429');
    };
    expect((await matchItem(sauce, { tacoIndex, searchUsda: failing })).match.source).toBe('ai');
    expect((await matchItem(sauce, { tacoIndex })).match.source).toBe('ai');
    // energia absurda da USDA não é aceita
    const absurd = [
      {
        fdcId: 9,
        description: 'x',
        foodNutrients: [{ nutrientId: 1008, unitName: 'KCAL', value: 5000 }],
      },
    ];
    expect((await matchItem(sauce, { tacoIndex, searchUsda: usda(absurd) })).match.source).toBe(
      'ai',
    );
  });

  it('candidatos da TACO: a melhor nota entre termos e nome, sem repetir alimento', () => {
    const list = tacoCandidates(tacoIndex, {
      search_terms_pt: 'feijão carioca cozido',
      name_pt: 'Feijão carioca',
    });
    expect(list[0]?.name).toBe('Feijão, carioca, cozido');
    expect(new Set(list.map((c) => c.foodId)).size).toBe(list.length);
    for (let i = 1; i < list.length; i++) {
      expect((list[i - 1] as { score: number }).score).toBeGreaterThanOrEqual(
        (list[i] as { score: number }).score,
      );
    }
  });
});
