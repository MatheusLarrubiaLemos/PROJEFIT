/**
 * Fase 5 — Progresso pelo app real (expo-router/testing-library) sobre um banco sql.js.
 *
 * Tendência à mão (§5.6, α = 0,1/dia, α_ef = 1 − 0,9^dias):
 *   90,0 → tendência 90,0; 89,0 (+1 dia) → 90 + 0,1 × (89 − 90) = 89,9;
 *   88,0 (+1 dia) → 89,9 + 0,1 × (88 − 89,9) = 89,71.
 */
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { addDays } from '@/core/age';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { goalForecast, weightStats } from '@/core/weight-trend';
import { seedDevData } from '@/db/dev-data';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight, listWeights } from '@/db/repositories/weights';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { formatDayLabel, formatKg } from '@/i18n/format';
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

beforeEach(async () => {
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
  useToast.getState().hide();
});

const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;
const text = (testID: string) => {
  const children = screen.getByTestId(testID).props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children);
};

describe('Fase 5 — tendência e estatísticas na tela (§5.6)', () => {
  it('três dias seguidos: tendência 89,7 kg, perdido 2,0 kg, ritmo e previsão ainda sem dados', async () => {
    addWeight(db(), { date: addDays(today, -2), weightKg: 90 });
    addWeight(db(), { date: addDays(today, -1), weightKg: 89 });
    addWeight(db(), { date: today, weightKg: 88 });
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(label('stat-current')).toBe(`${t.progress.stats.current}: 88,0 kg`);
    expect(label('stat-trend')).toBe(`${t.progress.stats.trend}: 89,7 kg`);
    expect(label('stat-lost')).toBe(`${t.progress.stats.lost}: 2,0 kg`);
    expect(label('stat-rate')).toBe(`${t.progress.stats.rate}: ${t.progress.noValue}`);
    expect(label('stat-forecast')).toBe(
      `${t.progress.stats.forecast}: ${t.progress.forecast.no_rate}`,
    );
    // o gráfico mostra o último dia com o valor e a tendência
    expect(text('weight-readout')).toBe('Hoje: 88,0 kg (tendência 89,7 kg)');
    // caminho até a meta: (90 − 88) / (90 − 80) = 20%
    expect(label('stat-goal')).toBe(`${t.progress.stats.goalProgress}: 20%`);
  });
});

describe('Fase 5 — 60 dias de dados de exemplo', () => {
  beforeEach(() => {
    seedDevData(db(), today);
  });

  it('ritmo e previsão iguais ao motor (§5.6); períodos e histórico', async () => {
    const points = listWeights(db()).map((w) => ({ date: w.date, weightKg: w.weightKg }));
    const stats = weightStats(points, { heightCm: 180, targetKg: 80, asOf: today });
    expect(stats).not.toBeNull();
    const forecast = goalForecast({
      trendKg: stats?.trendKg ?? 0,
      targetKg: 80,
      weeklyRateKg: stats?.weeklyRateKg ?? null,
      fromDate: today,
    });
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(label('stat-trend')).toBe(`${t.progress.stats.trend}: ${formatKg(stats?.trendKg ?? 0)}`);
    // os dados de exemplo perdem ~0,4 kg/semana: há ritmo e uma data prevista
    expect(stats?.weeklyRateKg).toBeLessThan(0);
    expect(forecast.status).toBe('ok');
    if (forecast.status === 'ok') {
      expect(label('stat-forecast')).toBe(
        `${t.progress.stats.forecast}: ${formatDayLabel(forecast.date, today)}`,
      );
    }
    for (const range of ['1M', '6M', '1A', 'all', '3M']) {
      await fireEvent.press(screen.getByTestId(`weight-ranges-${range}`));
      expect(screen.getByTestId('weight-chart')).toBeTruthy();
    }
    // histórico: 10 por vez
    expect(screen.getAllByTestId(/^weight-dev-/)).toHaveLength(10);
    await fireEvent.press(screen.getByTestId('history-more'));
    expect(screen.getAllByTestId(/^weight-dev-/)).toHaveLength(20);
  });

  it('calorias por dia: aderência de 7 e 30 dias', async () => {
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(text('adherence')).toMatch(/^\d de 7 dias registrados$/);
    await fireEvent.press(screen.getByTestId('calorie-ranges-30'));
    expect(text('adherence')).toMatch(/^\d+ de 30 dias registrados$/);
    expect(screen.getByTestId('week-pie')).toBeTruthy();
  });
});

describe('Fase 5 — registrar, editar e excluir pesagem', () => {
  it('registrar pela tela, corrigir o peso e excluir com "Desfazer"', async () => {
    addWeight(db(), { date: addDays(today, -1), weightKg: 90 });
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    await fireEvent.press(screen.getByTestId('register-weight'));
    expect(screen).toHavePathname('/progresso/registrar');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(screen.getByText(t.onboarding.errors.weight)).toBeTruthy(); // peso obrigatório
    await fireEvent.changeText(screen.getByTestId('weight-value'), '89,4');
    await fireEvent.changeText(screen.getByTestId('weight-waist'), '101');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(screen).toHavePathname('/progresso');
    const saved = listWeights(db()).find((w) => w.date === today);
    expect(saved).toMatchObject({ weightKg: 89.4, waistCm: 101, note: null });
    expect(label('stat-current')).toBe(`${t.progress.stats.current}: 89,4 kg`);

    await fireEvent.press(screen.getByTestId(`weight-${saved?.id}`));
    expect(screen).toHavePathname(`/progresso/pesagem/${saved?.id}`);
    await fireEvent.changeText(screen.getByTestId('weight-value'), '89,2');
    await fireEvent.changeText(screen.getByTestId('weight-waist'), '');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(listWeights(db()).find((w) => w.id === saved?.id)).toMatchObject({
      weightKg: 89.2,
      waistCm: null,
    });

    await fireEvent.press(screen.getByTestId(`weight-${saved?.id}`));
    await fireEvent.press(screen.getByTestId('weight-delete'));
    expect(screen).toHavePathname('/progresso');
    expect(listWeights(db())).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(listWeights(db())).toHaveLength(2);
  });
});
