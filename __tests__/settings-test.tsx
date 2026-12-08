/**
 * Fase 9 — Fontes e metodologia (com os números da pessoa), Sobre e privacidade e o tema.
 */
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { computeDailyTargets } from '@/core/daily-targets';
import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { getSetting } from '@/db/repositories/settings';
import { addWeight } from '@/db/repositories/weights';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { toProfileInput } from '@/features/profile/profile-input';
import { formatKcal } from '@/i18n/format';
import { t } from '@/i18n';
import { useThemePreference } from '@/ui/theme-preference';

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
const m = t.methodology;

beforeEach(async () => {
  useThemePreference.setState({ preference: 'system' });
  mockDb = await createTestDb();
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

describe('Fase 9 — Fontes e metodologia', () => {
  it('mostra as contas com os números da pessoa (iguais aos do motor)', async () => {
    addWeight(db(), { date: today, weightKg: 81 });
    const targets = computeDailyTargets(
      toProfileInput(getProfile(db()) as NonNullable<ReturnType<typeof getProfile>>),
      81,
      today,
    );
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('open-methodology'));
    expect(screen).toHavePathname('/perfil/metodologia');
    // 81 ÷ 1,80² = 25,0 → sobrepeso
    expect(
      screen.getByText(m.bmiFormula('81,0', '1,80', '25,0', t.bmiClasses.overweight)),
    ).toBeTruthy();
    expect(screen.getByText(m.target(formatKcal(targets.calories.kcal)))).toBeTruthy();
    expect(screen.getByText(/^EER = /)).toBeTruthy();
    expect(
      screen.getByText(
        m.macroLine(
          t.macros.protein,
          formatKcal(targets.calories.kcal),
          String(Math.round(targets.macros.split.proteinPct)),
          '4',
          String(targets.macros.proteinG),
        ),
      ),
    ).toBeTruthy();
    expect(screen.getByText('• ' + m.references[0])).toBeTruthy();
    expect(screen.getByText(/1\.500 kcal \(homens\) e 1\.200 kcal \(mulheres\)/)).toBeTruthy();
  });

  it('sem pesagem: pede o peso, mas mostra as referências', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil/metodologia' });
    expect(screen.getByTestId('methodology-no-weight')).toBeTruthy();
    expect(screen.getByTestId('methodology-references')).toBeTruthy();
  });
});

describe('Fase 9 — Sobre e tema', () => {
  it('Sobre: o que fica e o que sai do aparelho', async () => {
    addWeight(db(), { date: today, weightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('open-about'));
    expect(screen.getByText(t.about.stays)).toBeTruthy();
    expect(screen.getByText(t.about.leavesBarcode)).toBeTruthy();
    expect(screen.getByText(t.disclaimer)).toBeTruthy();
  });

  it('tema: grava a escolha e o app passa a usá-la', async () => {
    addWeight(db(), { date: today, weightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    await fireEvent.press(screen.getByTestId('theme-dark'));
    expect(getSetting(db(), 'theme')).toBe('dark');
    expect(useThemePreference.getState().preference).toBe('dark');
    expect(screen.getByTestId('theme-dark').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(screen.getByTestId('theme-system'));
    expect(useThemePreference.getState().preference).toBe('system');
  });
});
