import type { FoodRow } from '@/db/schema';
import type { AnalyzeResponse } from '@/server/contract';

import {
  activeMultiplier,
  AMOUNT_LIMITS,
  clampAmount,
  DEFAULT_ADDED_AMOUNT,
  itemNutrients,
  multiplyAmount,
  reviewItemFromFood,
  reviewItemsFrom,
  reviewTotals,
  servingLabelFor,
  setAmount,
  stepAmount,
  swapChoice,
} from '../review';

const per100Rice = { energy_kcal: 128, protein_g: 2.5, carbs_g: 28.1, fat_g: 0.2, fiber_g: 1.6 };
const per100Ai = { energy_kcal: 130, protein_g: 2.4, carbs_g: 28, fat_g: 0.3, fiber_g: 0.4 };

const response: AnalyzeResponse = {
  scanId: 's1',
  isFood: true,
  suggestedMeal: 'lunch',
  notes: [],
  model: 'claude-sonnet-5-5',
  promptVersion: 'v',
  latencyMs: 1,
  usage: { inputTokens: 1, outputTokens: 1, costUsd: null },
  items: [
    {
      id: 'i1',
      namePt: 'Arroz branco cozido',
      nameEn: 'rice, white, cooked',
      amount: 150,
      unit: 'g',
      portionDescription: '4 colheres de sopa',
      confidence: 'alta',
      preparation: 'cozido',
      match: { source: 'taco', foodId: 'taco:3', name: 'Arroz, tipo 1, cozido', score: 0.9 },
      alternatives: [
        { source: 'ai', foodId: 'ai:x', name: 'Arroz branco cozido', score: 0, per100: per100Ai },
      ],
      per100: per100Rice,
      nutrients: { energy_kcal: 192 },
    },
  ],
};

describe('itens da revisão (§7.7)', () => {
  const [rice] = reviewItemsFrom(response);

  it('vem do contrato com o casado primeiro e as alternativas depois', () => {
    expect(rice).toMatchObject({
      key: 'i1',
      label: 'Arroz branco cozido',
      amount: 150,
      baseAmount: 150,
      unit: 'g',
      confidence: 'alta',
      choice: { source: 'taco', foodId: 'taco:3', per100: per100Rice },
    });
    expect(rice.options.map((o) => o.foodId)).toEqual(['taco:3', 'ai:x']);
  });

  it('±10 g, quantidade digitada e limites de 1 a 2.000', () => {
    expect(stepAmount(rice, 10).amount).toBe(160);
    expect(stepAmount(rice, -10).amount).toBe(140);
    expect(stepAmount(setAmount(rice, 5), -10).amount).toBe(AMOUNT_LIMITS.min);
    expect(setAmount(rice, 5000).amount).toBe(AMOUNT_LIMITS.max);
    expect(setAmount(rice, 72.6).amount).toBe(73);
    expect(clampAmount(Number.NaN)).toBe(AMOUNT_LIMITS.min);
  });

  it('atalhos ½× 1× 1½× 2× sobre a quantidade estimada, e qual está ativo', () => {
    expect(multiplyAmount(rice, 0.5).amount).toBe(75);
    expect(multiplyAmount(stepAmount(rice, 30), 2).amount).toBe(300);
    expect(activeMultiplier(rice)).toBe(1);
    expect(activeMultiplier(multiplyAmount(rice, 1.5))).toBe(1.5);
    expect(activeMultiplier(stepAmount(rice, 10))).toBeNull();
  });

  it('nutrientes = por 100 × quantidade ÷ 100; trocar o alimento mantém a quantidade', () => {
    expect(itemNutrients(rice).energy_kcal).toBeCloseTo(192, 9);
    const swapped = swapChoice(stepAmount(rice, 50), 'ai:x');
    expect(swapped.amount).toBe(200);
    expect(swapped.choice.source).toBe('ai');
    expect(itemNutrients(swapped).energy_kcal).toBeCloseTo(260, 9);
    expect(swapChoice(rice, 'nao-existe')).toBe(rice);
    expect(reviewTotals([rice, swapped]).energy_kcal).toBeCloseTo(452, 9);
  });

  it('medida caseira só vale enquanto a quantidade for a estimada', () => {
    expect(servingLabelFor(rice)).toBe('4 colheres de sopa');
    expect(servingLabelFor(stepAmount(rice, 10))).toBeNull();
  });

  it('alimento adicionado pela busca começa na primeira porção ou em 100 g', () => {
    const base = {
      id: 'taco:53',
      source: 'taco',
      name: 'Pão, trigo, francês',
      nameEn: null,
      basis: 'g',
      per100: { energy_kcal: 300 },
    } as unknown as FoodRow;
    const withServing = reviewItemFromFood(
      { ...base, servings: [{ label: '1 unidade', amount: 50 }] },
      'k1',
    );
    expect(withServing).toMatchObject({
      key: 'k1',
      amount: 50,
      portionDescription: '1 unidade',
      confidence: null,
    });
    expect(reviewItemFromFood({ ...base, servings: [] }, 'k2').amount).toBe(DEFAULT_ADDED_AMOUNT);
  });
});
