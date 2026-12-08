/**
 * Fase 9 — refeições salvas, copiar refeição e receitas, pela interface.
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { addDays } from '@/core/age';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood } from '@/db/repositories/foods';
import { addLogEntry, listLogByDate } from '@/db/repositories/log';
import { saveProfile } from '@/db/repositories/profile';
import { getRecipe, listRecipes, recipeFoodId, saveRecipe } from '@/db/repositories/recipes';
import type { Meal } from '@/core/meals';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

let mockDb: AppDb | null = null;
jest.mock('@/db/database-provider', () => ({
  DatabaseProvider: ({ children }: PropsWithChildren) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DbContext } = require('@/db/db-context');
    return <DbContext.Provider value={mockDb}>{children}</DbContext.Provider>;
  },
}));

const db = () => mockDb as AppDb;
const today = todayIso();
const yesterday = addDays(today, -1);

function log(date: string, meal: Meal, name: string, kcal: number) {
  addLogEntry(db(), {
    date,
    meal,
    foodId: null,
    name,
    brand: null,
    amount: 100,
    unit: 'g',
    servingLabel: null,
    nutrients: { energy_kcal: kcal },
    source: 'quick',
    confidence: null,
    scanId: null,
  });
}

beforeEach(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
  saveProfile(mockDb, {
    sex: 'male',
    birthDate: '1996-01-01',
    heightCm: 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: 75,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
});

describe('Fase 9 — refeições salvas', () => {
  it('salva a refeição do dia com um nome e repete em outra refeição', async () => {
    log(today, 'lunch', 'Arroz', 200);
    log(today, 'lunch', 'Feijão', 100);
    await renderRouter('./src/app', {
      initialUrl: `/diario/refeicoes?date=${today}&meal=lunch`,
    });
    expect(screen.getByTestId('saved-meals-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('saved-meal-save'));
    expect(screen.getByText(t.diary.savedMeals.nameRequired)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('saved-meal-name'), '  Almoço fixo ');
    await fireEvent.press(screen.getByTestId('saved-meal-save'));
    const [saved] = listRecipes(db(), 'meal');
    expect(saved?.name).toBe('Almoço fixo');
    expect(saved?.items.map((i) => i.name)).toEqual(['Arroz', 'Feijão']);
    expect(screen.getByLabelText('Almoço fixo. 2 itens · 300 kcal')).toBeTruthy();
  });

  it('tocar na refeição salva adiciona os itens; excluir tira da lista', async () => {
    const saved = saveRecipe(db(), {
      kind: 'meal',
      name: 'Lanche',
      items: [
        {
          foodId: 'taco:3',
          name: 'Arroz',
          brand: null,
          amount: 100,
          unit: 'g',
          servingLabel: null,
          nutrients: { energy_kcal: 128 },
          source: 'taco',
        },
      ],
    });
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('meal-snack-add'));
    await fireEvent.press(screen.getByTestId('add-saved-meals'));
    expect(screen).toHavePathname('/diario/refeicoes');
    // sem itens no lanche de hoje: não oferece salvar
    expect(screen.queryByTestId('saved-meals-save-card')).toBeNull();
    await fireEvent.press(screen.getByTestId(`saved-meal-${saved.id}`));
    expect(screen).toHavePathname('/');
    expect(listLogByDate(db(), today).map((e) => [e.meal, e.name])).toEqual([['snack', 'Arroz']]);
    expect(getFood(db(), 'taco:3')?.lastUsedAt).not.toBeNull();

    await fireEvent.press(screen.getByTestId('meal-snack-add'));
    await fireEvent.press(screen.getByTestId('add-saved-meals'));
    await fireEvent.press(screen.getByTestId(`saved-meal-delete-${saved.id}`));
    expect(listRecipes(db(), 'meal')).toHaveLength(0);
    expect(screen.getByTestId('saved-meals-empty')).toBeTruthy();
  });
});

describe('Fase 9 — copiar refeição', () => {
  it('copia o almoço de ontem para o jantar de hoje', async () => {
    log(yesterday, 'lunch', 'Arroz', 200);
    log(yesterday, 'lunch', 'Ovo', 70);
    log(yesterday, 'breakfast', 'Pão', 150);
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('meal-dinner-add'));
    await fireEvent.press(screen.getByTestId('add-copy-meal'));
    expect(screen).toHavePathname('/diario/copiar');
    expect(screen.getByLabelText('Almoço: 2 itens · 270 kcal. Copiar')).toBeTruthy();
    expect(screen.queryByTestId('copy-meal-dinner')).toBeNull();
    await fireEvent.press(screen.getByTestId('copy-meal-lunch'));
    expect(screen).toHavePathname('/');
    expect(listLogByDate(db(), today).map((e) => [e.meal, e.name])).toEqual([
      ['dinner', 'Arroz'],
      ['dinner', 'Ovo'],
    ]);
  });

  it('dia sem registros', async () => {
    await renderRouter('./src/app', {
      initialUrl: `/diario/copiar?date=${today}&meal=lunch`,
    });
    expect(screen.getByTestId('copy-meal-empty')).toBeTruthy();
  });
});

describe('Fase 9 — receitas', () => {
  it('cria pela aba Meus, com ingrediente da busca, e a receita vira alimento', async () => {
    await renderRouter('./src/app', {
      initialUrl: `/diario/buscar?date=${today}&meal=lunch`,
    });
    await fireEvent.press(screen.getByTestId('search-tabs-mine'));
    expect(screen.getByText(t.diary.emptyMine)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('search-create-recipe'));
    expect(screen).toHavePathname('/diario/receita');

    // validações
    await fireEvent.press(screen.getByTestId('recipe-save'));
    expect(screen.getByText(t.diary.recipe.errors.name)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('recipe-name'), 'Arroz da casa');
    await fireEvent.press(screen.getByTestId('recipe-save'));
    expect(screen.getByText(t.diary.recipe.errors.items)).toBeTruthy();

    // ingrediente pela busca (pick=recipe): arroz cozido, 200 g
    await fireEvent.press(screen.getByTestId('recipe-add-ingredient'));
    expect(screen).toHavePathname('/diario/buscar');
    expect(screen.queryByTestId('search-create-recipe')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('search-input'), 'arroz tipo 1 cozido');
    await waitFor(() => expect(screen.getByTestId('food-taco:3')).toBeTruthy(), {
      timeout: 5000,
    });
    await fireEvent.press(screen.getByTestId('food-taco:3'));
    expect(screen).toHavePathname('/diario/receita');
    const amount = screen.getAllByTestId(/^recipe-amount-/)[0];
    await fireEvent.changeText(amount, '200');
    await fireEvent.changeText(screen.getByTestId('recipe-yield'), '400');
    await fireEvent.changeText(screen.getByTestId('recipe-portions'), '2');
    // arroz tipo 1 cozido (TACO): 128 kcal/100 g → 256 kcal em 400 g prontos = 64 kcal/100 g
    expect(screen.getByText(t.diary.recipe.per100('64'))).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('recipe-portions'), '1,5');
    await fireEvent.press(screen.getByTestId('recipe-save'));
    expect(screen.getByText(t.diary.recipe.errors.portions('1', '100'))).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('recipe-portions'), '2');
    await fireEvent.press(screen.getByTestId('recipe-save'));

    const [recipe] = listRecipes(db(), 'recipe');
    expect(recipe?.name).toBe('Arroz da casa');
    const food = getFood(db(), recipeFoodId(recipe?.id ?? ''));
    expect(food?.per100.energy_kcal).toBeCloseTo(64, 0);
    expect(food?.servings).toEqual([{ label: t.diary.recipe.portionName, amount: 200 }]);
    expect(screen.getByTestId(`food-${food?.id}`)).toBeTruthy();
  });

  it('edita pelo detalhe do alimento e exclui', async () => {
    const recipe = saveRecipe(db(), {
      kind: 'recipe',
      name: 'Sopa',
      items: [
        {
          foodId: null,
          name: 'Legumes',
          brand: null,
          amount: 300,
          unit: 'g',
          servingLabel: null,
          nutrients: { energy_kcal: 90 },
          source: 'quick',
        },
      ],
      yieldG: null,
      portions: null,
    });
    await renderRouter('./src/app', {
      initialUrl: `/diario/alimento/${recipeFoodId(recipe.id)}?date=${today}&meal=dinner`,
    });
    await fireEvent.press(screen.getByTestId('food-edit-recipe'));
    expect(screen).toHavePathname('/diario/receita');
    expect(screen.getByDisplayValue('Sopa')).toBeTruthy();
    expect(screen.getByDisplayValue('300')).toBeTruthy();
    expect(screen.getByText(t.diary.recipe.per100('30'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('recipe-delete'));
    expect(getRecipe(db(), recipe.id)).toBeUndefined();
    expect(getFood(db(), recipeFoodId(recipe.id))).toBeUndefined();
  });
});
