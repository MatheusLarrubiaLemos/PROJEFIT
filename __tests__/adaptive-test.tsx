/**
 * Fase 9 — "Marcar dia como completo" (§8.3) e a calibração do gasto (§5.7) no app real.
 */
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { addDays } from '@/core/age';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { isDayComplete, setDayComplete } from '@/db/repositories/days';
import { addLogEntry } from '@/db/repositories/log';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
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
const a = t.progress.adaptive;

function logKcal(date: string, kcal: number) {
  addLogEntry(db(), {
    date,
    meal: 'lunch',
    foodId: null,
    name: 'Almoço',
    brand: null,
    amount: 1,
    unit: 'g',
    servingLabel: null,
    nutrients: { energy_kcal: kcal, protein_g: 0, carbs_g: 0, fat_g: 0 },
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

describe('Fase 9 — dia completo', () => {
  it('não aparece em dia vazio', async () => {
    addWeight(db(), { date: today, weightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.queryByTestId('complete-day-card')).toBeNull();
  });

  it('marca o dia e desmarca', async () => {
    addWeight(db(), { date: today, weightKg: 80 });
    logKcal(today, 500);
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('complete-day-mark'));
    expect(isDayComplete(db(), today)).toBe(true);
    expect(screen.getByText(t.diary.completeDay.done)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('complete-day-unmark'));
    expect(isDayComplete(db(), today)).toBe(false);
  });
});

describe('Fase 9 — calibração do gasto no Progresso', () => {
  it('sem dados suficientes: explica o que falta', async () => {
    addWeight(db(), { date: today, weightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(screen.getByTestId('adaptive-progress').props.children).toBe(a.progress(28, 0, 0)); // a janela termina ontem: hoje não está marcado
  });

  it('4 semanas completas com peso estável: sugere, aceita e volta à fórmula', async () => {
    for (let i = 1; i <= 28; i++) {
      const date = addDays(today, -i);
      logKcal(date, 2500);
      setDayComplete(db(), date, true);
      if (i % 5 === 1) addWeight(db(), { date, weightKg: 80 });
    }
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(screen.getByTestId('adaptive-suggestion').props.children).toBe(
      a.suggestion('2.500 kcal'),
    );
    await fireEvent.press(screen.getByTestId('adaptive-accept'));
    expect(getProfile(db())?.maintenanceOverrideKcal).toBe(2500);
    expect(screen.getByTestId('adaptive-in-use')).toBeTruthy();
    expect(screen.queryByTestId('adaptive-accept')).toBeNull();
    await fireEvent.press(screen.getByTestId('adaptive-revert'));
    expect(getProfile(db())?.maintenanceOverrideKcal).toBeNull();
  });
});
