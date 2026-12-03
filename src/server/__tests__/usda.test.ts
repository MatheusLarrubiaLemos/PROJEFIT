/**
 * @jest-environment node
 */
import fixture from './fixtures/usda-quinoa.json';

import { createUsdaSearch, usdaPer100, type UsdaFood } from '../usda';

const foods = fixture.foods as UsdaFood[];

describe('USDA FoodData Central (§6.4)', () => {
  it('SR Legacy: energia 1008 e nutrientes nas unidades do catálogo (resposta real)', () => {
    const cooked = usdaPer100(foods[0] as UsdaFood);
    expect((foods[0] as UsdaFood).description).toBe('Quinoa, cooked');
    expect(cooked).toMatchObject({
      energy_kcal: 120,
      protein_g: 4.4,
      fat_g: 1.92,
      carbs_g: 21.3,
      fiber_g: 2.8,
      sodium_mg: 7,
      vit_d_ug: 0,
    });
  });

  it('Foundation sem 1008: usa Atwater específico (2048) antes do geral (2047)', () => {
    const flour = foods[2] as UsdaFood;
    expect(flour.dataType).toBe('Foundation');
    expect(usdaPer100(flour).energy_kcal).toBe(378);
  });

  it('sem energia nenhuma: calcula pelos macros; converte unidades; ignora o incompatível', () => {
    const food: UsdaFood = {
      fdcId: 1,
      description: 'teste',
      foodNutrients: [
        { nutrientId: 1003, unitName: 'G', value: 10 },
        { nutrientId: 1005, unitName: 'G', value: 20 },
        { nutrientId: 1004, unitName: 'G', value: 5 },
        { nutrientId: 1093, unitName: 'G', value: 0.4 }, // sódio em g → 400 mg
        { nutrientId: 1114, unitName: 'IU', value: 40 }, // UI não converte → fica de fora
        { nutrientId: 1162, unitName: 'MG', value: null },
      ],
    };
    const per100 = usdaPer100(food);
    expect(per100.energy_kcal).toBeCloseTo(10 * 4 + 20 * 4 + 5 * 9, 9);
    expect(per100.sodium_mg).toBeCloseTo(400, 9);
    expect(per100.vit_d_ug).toBeUndefined();
    expect(per100.vit_c_mg).toBeUndefined();
    expect(usdaPer100({ fdcId: 2, description: 'x', foodNutrients: [] })).toEqual({});
  });

  it('busca: POST com Foundation + SR Legacy; DEMO_KEY sem chave; erro HTTP vira exceção', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify(fixture), { status: 200 });
    }) as typeof fetch;
    const results = await createUsdaSearch(undefined, fakeFetch)('quinoa, cooked');
    expect(results).toHaveLength(3);
    expect(calls[0]?.url).toContain('api_key=DEMO_KEY');
    expect(calls[0]?.body).toEqual({
      query: 'quinoa, cooked',
      dataType: ['Foundation', 'SR Legacy'],
      pageSize: 5,
    });
    const failing = (async () => new Response('limite', { status: 429 })) as typeof fetch;
    await expect(createUsdaSearch('k', failing)('x')).rejects.toThrow('USDA 429');
    const empty = (async () => new Response('{}', { status: 200 })) as typeof fetch;
    expect(await createUsdaSearch('k', empty)('x')).toEqual([]);
  });
});
