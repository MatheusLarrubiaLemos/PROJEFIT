/**
 * Fase 4 — Definição de pronto: 3 alimentos em 3 refeições produzem totais e pizza iguais ao
 * cálculo manual (aqui, pela interface do app real, sobre um banco sql.js com a TACO).
 *
 * Cálculo manual (TACO por 100 g):
 *   café   — pão francês 50 g:            150 kcal · P 4    · C 29,3  · G 1,55
 *   almoço — arroz tipo 1 cozido 150 g:   192 kcal · P 3,75 · C 42,15 · G 0,3
 *   jantar — peito de frango grelhado 120 g: 190,8 kcal · P 38,4 · C 0 · G 3
 *   total  — 532,8 kcal · P 46,15 · C 71,45 · G 4,85 → meta 2.550: restam 2.017,2 kcal
 *   pizza  — P 184,6 + C 285,8 + G 43,65 = 514,05 kcal → 35,9% · 55,6% · 8,5%
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { addDays } from '@/core/age';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood } from '@/db/repositories/foods';
import { listLogByDate } from '@/db/repositories/log';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
import type { FoodRow } from '@/db/schema';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { logFood } from '@/features/diary/actions';
import { t } from '@/i18n';
import { useToast } from '@/ui/toast';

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

// Fluxos inteiros pela interface (várias telas e buscas): folga para máquinas carregadas (CI).
jest.setTimeout(30_000);

beforeEach(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
  // Caso A da §5.8: meta de 2.550 kcal, P 159 · C 287 · G 85 g.
  saveProfile(mockDb, {
    sex: 'male',
    birthDate: '1996-01-01',
    heightCm: 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: 80,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  addWeight(mockDb, { date: '2026-12-01', weightKg: 90 });
  useToast.getState().hide();
});

const text = (testID: string) => {
  const children = screen.getByTestId(testID).props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children);
};

async function addViaSearch(meal: string, query: string, foodId: string, grams: string) {
  await fireEvent.press(screen.getByTestId(`meal-${meal}-add`));
  expect(screen).toHavePathname('/diario/adicionar');
  await fireEvent.press(screen.getByTestId('add-search'));
  expect(screen).toHavePathname('/diario/buscar');
  await fireEvent.changeText(screen.getByTestId('search-input'), query);
  // a busca espera a pessoa parar de digitar (250 ms)
  await waitFor(() => expect(screen.getByTestId(`food-${foodId}`)).toBeTruthy(), {
    timeout: 5000,
  });
  await fireEvent.press(screen.getByTestId(`food-${foodId}`));
  await fireEvent.changeText(screen.getByTestId('food-amount'), grams);
  await fireEvent.press(screen.getByTestId('food-add'));
  expect(screen).toHavePathname('/');
}

describe('Fase 4 — 3 alimentos em 3 refeições, pela interface', () => {
  it('totais, refeições e as três pizzas iguais ao cálculo manual', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByTestId('today-screen')).toBeTruthy();
    expect(screen.getByText(t.diary.pieEmpty)).toBeTruthy();

    await addViaSearch('breakfast', 'pão francês', 'taco:53', '50');
    await addViaSearch('lunch', 'arroz tipo 1 cozido', 'taco:3', '150');
    await addViaSearch('dinner', 'frango peito grelhado', 'taco:410', '120');

    // banco: cópias congeladas com os valores da TACO
    const saved = listLogByDate(db(), today);
    expect(saved.map((e) => [e.meal, e.name, e.amount])).toEqual([
      ['breakfast', 'Pão, trigo, francês', 50],
      ['lunch', 'Arroz, tipo 1, cozido', 150],
      ['dinner', 'Frango, peito, sem pele, grelhado', 120],
    ]);

    // calorias: 532,8 consumidas; restam 2.017 de 2.550
    expect(
      screen.getByLabelText('533 kcal consumidas de 2.550 kcal. Restam 2.017 kcal.'),
    ).toBeTruthy();
    expect(text('calorie-status')).toBe('Restam 2.017 kcal');
    expect(text('calorie-goal')).toBe('Meta: 2.550 kcal');

    // subtotais das refeições
    expect(text('meal-breakfast-kcal')).toBe('150 kcal');
    expect(text('meal-lunch-kcal')).toBe('192 kcal');
    expect(text('meal-dinner-kcal')).toBe('191 kcal');
    expect(text('meal-snack-kcal')).toBe('0 kcal');

    // pizza de macros: consumido/meta (%), pela energia dos macros
    expect(screen.getByText(' 46/159 g (36%)')).toBeTruthy();
    expect(screen.getByText(' 71/287 g (56%)')).toBeTruthy();
    expect(screen.getByText(' 5/85 g (8%)')).toBeTruthy();

    // pizza de refeições (kcal por refeição; lanches vazio some)
    await fireEvent.press(screen.getByTestId('pie-tabs-meals'));
    expect(screen.getByText(' 150 kcal (28%)')).toBeTruthy();
    expect(screen.getByText(' 192 kcal (36%)')).toBeTruthy();
    expect(screen.getByText(' 191 kcal (36%)')).toBeTruthy();
    // "Lanches" vazio não vira fatia: o nome só aparece no título da seção
    expect(screen.getByText(t.diary.meals.snack)).toBeTruthy();
    expect(screen.queryByText(/^Lanches \d/)).toBeNull();
    expect(screen.getByText(/^Café da manhã 150 kcal/)).toBeTruthy();

    // pizza de alimentos, do que tem mais kcal ao que tem menos
    await fireEvent.press(screen.getByTestId('pie-tabs-foods'));
    expect(screen.getByText('Arroz, tipo 1, cozido')).toBeTruthy();
    expect(screen.getAllByText(' 192 kcal (36%)')).toHaveLength(1);
    expect(screen.getAllByText(' 150 kcal (28%)')).toHaveLength(1);

    // destaques: fibra 3,6 de 38 g; sódio 386 de 2.000 mg; açúcar sem dados na TACO
    expect(screen.getByText('Fibra: 3,6 g de 38,0 g')).toBeTruthy();
    expect(screen.getByText('Sódio: 386 mg de 2.000 mg')).toBeTruthy();
    expect(screen.getByText(`Açúcar adicionado: ${t.diary.noData}`)).toBeTruthy();
  });
});

describe('editar, excluir e desfazer', () => {
  let arroz: FoodRow;
  beforeEach(() => {
    arroz = getFood(db(), 'taco:3') as FoodRow;
    logFood(db(), { food: arroz, amount: 100, meal: 'lunch', date: today });
  });

  it('tocar no item abre a edição; nova quantidade recalcula', async () => {
    const [entry] = listLogByDate(db(), today);
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(text('meal-lunch-kcal')).toBe('128 kcal');
    await fireEvent.press(screen.getByTestId(`entry-${entry?.id}`));
    expect(screen).toHavePathname(`/diario/item/${entry?.id}`);
    await fireEvent.changeText(screen.getByTestId('entry-amount'), '150');
    expect(text('entry-preview')).toContain('192 kcal');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(screen).toHavePathname('/');
    expect(text('meal-lunch-kcal')).toBe('192 kcal');
  });

  it('excluir pela ação de acessibilidade (o mesmo do deslizar) e desfazer no aviso', async () => {
    const [entry] = listLogByDate(db(), today);
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent(screen.getByTestId(`entry-${entry?.id}`), 'accessibilityAction', {
      nativeEvent: { actionName: 'delete' },
    });
    expect(listLogByDate(db(), today)).toEqual([]);
    expect(text('meal-lunch-kcal')).toBe('0 kcal');
    expect(screen.getByTestId('toast')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(listLogByDate(db(), today)).toEqual([entry]);
    expect(text('meal-lunch-kcal')).toBe('128 kcal');
  });
});

describe('outras formas de adicionar', () => {
  it('copiar de ontem traz todos os itens do dia anterior', async () => {
    const arroz = getFood(db(), 'taco:3') as FoodRow;
    const pao = getFood(db(), 'taco:53') as FoodRow;
    logFood(db(), { food: pao, amount: 50, meal: 'breakfast', date: addDays(today, -1) });
    logFood(db(), { food: arroz, amount: 150, meal: 'lunch', date: addDays(today, -1) });
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('meal-dinner-add'));
    await fireEvent.press(screen.getByTestId('add-copy-yesterday'));
    expect(screen).toHavePathname('/');
    expect(text('meal-breakfast-kcal')).toBe('150 kcal');
    expect(text('meal-lunch-kcal')).toBe('192 kcal');
    expect(screen.getByText(t.diary.copied(2))).toBeTruthy();
  });

  it('adição rápida: só as calorias, na refeição escolhida', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('meal-snack-add'));
    await fireEvent.press(screen.getByTestId('add-quick'));
    expect(screen).toHavePathname('/diario/rapido');
    await fireEvent.press(screen.getByTestId('quick-save'));
    expect(screen.getByText(t.diary.errors.kcal)).toBeTruthy(); // kcal é obrigatória
    await fireEvent.changeText(screen.getByTestId('quick-kcal'), '250');
    await fireEvent.press(screen.getByTestId('quick-save'));
    expect(screen).toHavePathname('/');
    expect(text('meal-snack-kcal')).toBe('250 kcal');
    const [entry] = listLogByDate(db(), today);
    expect(entry).toMatchObject({
      meal: 'snack',
      name: t.diary.quickNameDefault,
      nutrients: { energy_kcal: 250 },
    });
  });

  it('água: +250, +500 e desfazer', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(text('water-total')).toBe('0 mL de 3.000 mL');
    await fireEvent.press(screen.getByTestId('water-250'));
    await fireEvent.press(screen.getByTestId('water-500'));
    expect(text('water-total')).toBe('750 mL de 3.000 mL');
    await fireEvent.press(screen.getByTestId('water-undo'));
    expect(text('water-total')).toBe('250 mL de 3.000 mL');
  });

  it('dia anterior: ◀ mostra "Ontem" e os itens daquele dia', async () => {
    const pao = getFood(db(), 'taco:53') as FoodRow;
    logFood(db(), { food: pao, amount: 100, meal: 'breakfast', date: addDays(today, -1) });
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(text('meal-breakfast-kcal')).toBe('0 kcal');
    await fireEvent.press(screen.getByTestId('day-previous'));
    expect(screen.getByText('Ontem')).toBeTruthy();
    expect(text('meal-breakfast-kcal')).toBe('300 kcal');
  });
});
