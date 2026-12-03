/**
 * Fase 8 — Nutrientes pelo app real (expo-router/testing-library), sobre um banco sql.js com a
 * TACO.
 *
 * Dia montado com alimentos conhecidos (TACO 4ª ed.), conta à mão:
 *   arroz (3) 150 g + feijão (561) 100 g + ovo (488) 50 g
 *   energia 128 × 1,5 + 76 + 146 × 0,5 = 341 kcal; ferro 0,15 + 1,3 + 0,75 = 2,2 mg;
 *   cálcio 6 + 27 + 24,5 = 57,5 mg; potássio 22,5 + 255 + 69,5 = 347 mg; sódio 1,5 + 2 + 73 =
 *   76,5 mg; retinol 0 + 0 + 16 = 16 µg; colesterol 0 + 0 + 198,5 = 198,5 mg.
 *   Vitamina D: a TACO não traz → "Sem dados". Vitamina C: só o feijão tem (0 mg) → dados parciais,
 *   76 de 341 kcal = 22%.
 * Fígado grelhado (356), 100 g: retinol 14.574 µg (UL 3.000) e cobre 12,58 mg (UL 10).
 */
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { addDays } from '@/core/age';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getFood } from '@/db/repositories/foods';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
import type { FoodRow } from '@/db/schema';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { logFood } from '@/features/diary/actions';
import { t } from '@/i18n';
import { formatLongDate } from '@/i18n/format';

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
const food = (id: string) => getFood(db(), id) as FoodRow;
const s = t.nutrientsScreen;

const ARROZ = 'Arroz, tipo 1, cozido';
const OVO = 'Ovo, de galinha, inteiro, cozido/10minutos';

function logLunch(date: string) {
  logFood(db(), { food: food('taco:3'), amount: 150, meal: 'lunch', date });
  logFood(db(), { food: food('taco:561'), amount: 100, meal: 'lunch', date });
  logFood(db(), { food: food('taco:488'), amount: 50, meal: 'lunch', date });
}

const logLiver = (date: string) =>
  logFood(db(), { food: food('taco:356'), amount: 100, meal: 'dinner', date });

beforeEach(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
  // H, 30 anos, 180 cm: DRIs da faixa 19–30/31–50 (ferro 8 mg, cálcio 1.000 mg, potássio 3.400 mg)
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
  addWeight(mockDb, { date: addDays(today, -10), weightKg: 90 });
});

const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;
const text = (testID: string) => {
  const children = screen.getByTestId(testID).props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children);
};

describe('Fase 8 — dia com alimentos conhecidos (pronto da fase)', () => {
  it('somas iguais ao cálculo à mão; vitamina D sem dados; vitamina C parcial', async () => {
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });

    expect(label('nutrient-energy_kcal')).toMatch(
      /^Energia\. 341 kcal de [\d.]+ kcal\. \d+% da meta\. Dentro da meta$/,
    );
    expect(label('nutrient-iron_mg')).toBe('Ferro. 2,2 mg de 8 mg. 28% da meta. Abaixo da meta');
    expect(label('nutrient-calcium_mg')).toBe(
      'Cálcio. 58 mg de 1.000 mg. 6% da meta. Abaixo da meta',
    );
    expect(label('nutrient-potassium_mg')).toBe(
      'Potássio. 347 mg de 3.400 mg. 10% da meta. Abaixo da meta',
    );
    expect(label('nutrient-sodium_mg')).toBe(
      'Sódio. 77 mg de 2.000 mg. 4% do limite. Dentro do limite',
    );
    expect(label('nutrient-retinol_ug')).toBe(
      'Retinol (vitamina A pré-formada). 16 µg de 3.000 µg. 1% do UL. Abaixo do limite superior (UL)',
    );
    expect(label('nutrient-cholesterol_mg')).toBe('Colesterol. 199 mg. Informativo');
    // cobertura (§6.1): sem dado não vira zero
    expect(label('nutrient-vit_d_ug')).toBe('Vitamina D. Sem dados');
    expect(label('nutrient-vit_c_mg')).toBe(
      'Vitamina C. 0 mg de 90 mg. 0% da meta. Abaixo da meta. dados parciais (22%)',
    );
    expect(screen.getByTestId('nutrients-coverage-note')).toBeTruthy();
    expect(screen.queryByTestId('nutrients-ul-alert')).toBeNull();
    // rosca comparativa: anel de fora consumido, de dentro a meta
    expect(
      screen.getByLabelText(
        /^Energia dos macros\. Consumido: Proteína \d+ por cento, .*\. Meta: Proteína \d+ por cento, /,
      ),
    ).toBeTruthy();
    expect(screen.getByText(s.compareHint)).toBeTruthy();
  });

  it('toque → quem mais contribuiu, os sem dado e as referências', async () => {
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });

    await fireEvent.press(screen.getByTestId('nutrient-iron_mg'));
    expect(screen).toHavePathname('/nutrientes/iron_mg');
    expect(text('nutrient-amount')).toBe('2,2 mg de 8 mg');
    expect(screen.getAllByTestId(/^contributor-/).map((el) => el.props.testID)).toEqual([
      'contributor-taco:561',
      'contributor-taco:488',
      'contributor-taco:3',
    ]);
    expect(label('contributor-taco:561')).toBe(
      s.contributorA11y('Feijão, carioca, cozido', '1,3 mg', '59%'),
    );
    expect(label('contributor-taco:488')).toBe(s.contributorA11y(OVO, '0,8 mg', '34%'));
    expect(screen.getByText(s.goalLine(s.goalSources.rda, '8 mg'))).toBeTruthy();
    expect(screen.getByText(s.ulLine('45 mg'))).toBeTruthy();
    expect(screen.queryByTestId('nutrient-missing')).toBeNull();
  });

  it('vitamina C: nenhum alimento somou; os sem dado aparecem à parte', async () => {
    logLunch(today);
    await renderRouter('./src/app', {
      initialUrl: `/nutrientes/vit_c_mg?date=${today}&period=day`,
    });
    expect(screen.getByText(s.contributorsEmpty)).toBeTruthy();
    expect(screen.getByText(`${ARROZ} · ${OVO}`)).toBeTruthy();
    expect(screen.getByText(s.coverageLine('22%'))).toBeTruthy();
  });

  it('sódio: limite da OMS, sal equivalente, AI e CDRR', async () => {
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: `/nutrientes/sodium_mg?date=${today}` });
    expect(screen.getByText(s.goalLine(s.goalSources.who, '2.000 mg'))).toBeTruthy();
    expect(screen.getByText(s.references.salt_g('5 g'))).toBeTruthy();
    expect(screen.getByText(s.references.dri_ai('1.500 mg'))).toBeTruthy();
    expect(screen.getByText(s.references.cdrr('2.300 mg'))).toBeTruthy();
  });
});

describe('Fase 8 — limite superior (UL) respeitando o escopo', () => {
  it('fígado: retinol e cobre acima do UL; vitamina A (RAE) sem alerta próprio', async () => {
    logLiver(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    expect(screen.getByTestId('nutrients-ul-alert')).toBeTruthy();
    expect(
      screen.getByText(s.ulAlert(`${t.nutrients.copper_mg}, ${t.nutrients.retinol_ug}`)),
    ).toBeTruthy();
    expect(label('nutrient-retinol_ug')).toMatch(/Acima do limite superior \(UL\)$/);
    expect(label('nutrient-vit_a_rae_ug')).toMatch(/Meta atingida$/);
    // niacina: o UL vale só para a forma sintética; 11,9 mg do fígado não alertam
    expect(label('nutrient-niacin_mg')).toMatch(/Abaixo da meta$/);

    await fireEvent.press(screen.getByTestId('nutrient-vit_a_rae_ug'));
    expect(screen.getByText(s.ulScopes.preformed_retinol('3.000 µg'))).toBeTruthy();
  });

  it('niacina: UL só da forma sintética, explicado no detalhe', async () => {
    logLiver(today);
    await renderRouter('./src/app', { initialUrl: `/nutrientes/niacin_mg?date=${today}` });
    expect(screen.getByText(s.ulScopes.synthetic_only('35 mg'))).toBeTruthy();
    expect(screen.getByText(s.notes.niacin)).toBeTruthy();
  });
});

describe('Fase 8 — semana: média por dia registrado', () => {
  it('dois dias registrados em sete: média por dia, faixa de datas e alerta da média', async () => {
    logLunch(addDays(today, -2));
    logLiver(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    // no dia de hoje, só o fígado
    expect(label('nutrient-energy_kcal')).toMatch(/^Energia\. 225 kcal de /);

    await fireEvent.press(screen.getByTestId('nutrients-period-week'));
    expect(text('nutrients-week-range')).toContain(s.loggedDays(2));
    // (341 + 225) ÷ 2 = 283 kcal/dia; retinol (16 + 14.574) ÷ 2 = 7.295 µg/dia, acima do UL
    expect(label('nutrient-energy_kcal')).toMatch(/^Energia\. 283 kcal de /);
    expect(label('nutrient-retinol_ug')).toMatch(/^Retinol \(vitamina A pré-formada\)\. 7\.295 µg/);
    // cobre: (0,24 + 12,58) ÷ 2 = 6,41 mg/dia, abaixo do UL de 10 mg
    expect(label('nutrient-copper_mg')).toMatch(/^Cobre\. 6,41 mg de 0,9 mg\. .*Meta atingida$/);

    await fireEvent.press(screen.getByTestId('nutrient-retinol_ug'));
    expect(screen).toHavePathname('/nutrientes/retinol_ug');
    expect(screen.getByText(s.contributorsTitleWeek)).toBeTruthy();
    // por dia registrado: 14.574 ÷ 2 = 7.287 µg
    expect(label('contributor-taco:356')).toBe(
      s.contributorA11y('Carne, bovina, fígado, grelhado', '7.287 µg', '100%'),
    );
    // ovo: 16 ÷ 2 = 8 µg/dia, 0,1% do total → "<1%", nunca "0%" (não é zero)
    expect(label('contributor-taco:488')).toBe(
      s.contributorA11y(OVO, '8 µg', s.shareUnderOneSpoken),
    );
    expect(screen.getByText(`8 µg · ${s.shareUnderOne}`)).toBeTruthy();
    expect(screen.getByText(s.referencesTitle)).toBeTruthy();
  });

  it('depois de escolher outro dia, ▶ para na semana que termina hoje', async () => {
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('day-previous'));
    await fireEvent.press(screen.getByTestId('nutrients-period-week'));
    expect(label('day-label')).toBe(
      `${s.weekA11y(formatLongDate(addDays(today, -9)), formatLongDate(addDays(today, -3)))}. ${t.diary.openCalendar}`,
    );
    // de hoje − 3, sete dias à frente passariam de hoje: para em hoje
    await fireEvent.press(screen.getByTestId('day-next'));
    expect(label('day-label')).toBe(
      `${s.weekA11y(formatLongDate(addDays(today, -6)), formatLongDate(today))}. ${t.diary.openCalendar}`,
    );
    expect(text('nutrients-week-range')).toContain(s.loggedDays(1));
    await fireEvent.press(screen.getByTestId('nutrients-period-day'));
    expect(label('day-label')).toBe(`${s.dayA11y(formatLongDate(today))}. ${t.diary.openCalendar}`);
  });

  it('semana anda de 7 em 7 dias; sete dias vazios mostram o aviso', async () => {
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    await fireEvent.press(screen.getByTestId('nutrients-period-week'));
    expect(text('nutrients-week-range')).toContain(s.loggedDays(1));
    await fireEvent.press(screen.getByTestId('day-previous'));
    expect(screen.getByText(s.emptyWeek)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-next'));
    expect(text('nutrients-week-range')).toContain(s.loggedDays(1));
  });
});

describe('Fase 8 — estados vazios e sem metas', () => {
  it('dia sem registro: aviso e atalho para o diário', async () => {
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    expect(screen.getByText(s.emptyDay)).toBeTruthy();
    await fireEvent.press(screen.getByText(s.openDiary));
    expect(screen).toHavePathname('/');
  });

  it('dia anterior pelo seletor de data', async () => {
    logLunch(addDays(today, -1));
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    expect(screen.getByText(s.emptyDay)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-previous'));
    expect(label('nutrient-iron_mg')).toBe('Ferro. 2,2 mg de 8 mg. 28% da meta. Abaixo da meta');
  });

  it('sem metas (sem peso): aviso, nota de cobertura e detalhe sem referências', async () => {
    // outro banco: perfil sem nenhuma pesagem → sem metas calculadas
    mockDb = await createTestDb();
    seedTaco(mockDb);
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
    logLunch(today);
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    expect(screen.getByText(s.noTargets)).toBeTruthy();
    expect(screen.getByTestId('nutrients-coverage-note')).toBeTruthy();
    expect(label('nutrient-iron_mg')).toBe('Ferro. 2,2 mg. Informativo');
    expect(screen.getByText(t.disclaimer)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('nutrient-vit_d_ug'));
    expect(screen.getByTestId('nutrient-detail')).toBeTruthy();
    expect(screen.queryByTestId('nutrient-references')).toBeNull();
  });

  it('quantidade pequena que não é zero: "<1 mg" e "<1%", nunca "0"', async () => {
    // arroz 30 g → sódio 0,3 mg; ovo 50 g → 73 mg
    logFood(db(), { food: food('taco:3'), amount: 30, meal: 'lunch', date: today });
    logFood(db(), { food: food('taco:488'), amount: 50, meal: 'lunch', date: today });
    await renderRouter('./src/app', { initialUrl: `/nutrientes/sodium_mg?date=${today}` });
    expect(label('contributor-taco:3')).toBe(
      s.contributorA11y(ARROZ, '<1 mg', s.shareUnderOneSpoken),
    );
    expect(screen.getByText(`<1 mg · ${s.shareUnderOne}`)).toBeTruthy();
  });

  it('código inválido no detalhe não mostra nada', async () => {
    await renderRouter('./src/app', { initialUrl: '/nutrientes/nao_existe' });
    expect(screen.queryByTestId('nutrient-detail')).toBeNull();
  });
});
