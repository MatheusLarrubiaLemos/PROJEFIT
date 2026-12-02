/**
 * Fase 3 — edição do perfil e Perfil sem pesagem, pelo app real (expo-router/testing-library)
 * sobre um banco sql.js com as mesmas migrations. Cobre os achados da revisão da Fase 3.
 */
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { todayIso } from '@/core/dates';
import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import type { Sex, WeeklyRateKg } from '@/core/types';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { addWeight, listWeights } from '@/db/repositories/weights';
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

async function setup(p: {
  sex?: Sex;
  heightCm?: number;
  weightKg?: number | null;
  targetWeightKg?: number;
  weeklyRateKg?: WeeklyRateKg;
}) {
  mockDb = await createTestDb();
  saveProfile(mockDb, {
    sex: p.sex ?? 'male',
    birthDate: '1996-01-01',
    heightCm: p.heightCm ?? 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: p.targetWeightKg ?? 80,
    weeklyRateKg: p.weeklyRateKg ?? 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
    consentAt: '2026-12-01T10:00:00.000Z',
  });
  const weightKg = p.weightKg === undefined ? 90 : p.weightKg;
  if (weightKg !== null) addWeight(mockDb, { date: '2026-12-01', weightKg });
}

const value = (testID: string) => screen.getByTestId(testID).props.value as string;
const checked = (testID: string) =>
  (screen.getByTestId(testID).props.accessibilityState as { checked?: boolean }).checked;

describe('editar o perfil', () => {
  it('salvar mudando só a atividade não arredonda altura nem peso, nem cria pesagem', async () => {
    await setup({ heightCm: 175.5, weightKg: 89.45 });
    await renderRouter('./src/app', { initialUrl: '/perfil/editar' });
    expect(value('edit-height')).toBe('175,5');
    expect(value('edit-weight')).toBe('89,45');
    expect(value('edit-target')).toBe('80');
    await fireEvent.press(screen.getByText(t.activityLevels.active.label));
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(getProfile(db())).toMatchObject({ heightCm: 175.5, activityLevel: 'active' });
    expect(listWeights(db()).map((w) => w.weightKg)).toEqual([89.45]);
  });

  it('peso-meta já atingido: dá para salvar outras mudanças', async () => {
    await setup({ weightKg: 79.5, targetWeightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/perfil/editar' });
    await fireEvent.press(screen.getByText(t.activityLevels.active.label));
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(screen.queryByText(t.onboarding.errors.targetNotBelow)).toBeNull();
    expect(getProfile(db())).toMatchObject({ activityLevel: 'active', targetWeightKg: 80 });
  });

  it('um peso-meta NOVO acima do peso atual continua bloqueado', async () => {
    await setup({ weightKg: 79.5, targetWeightKg: 80 });
    await renderRouter('./src/app', { initialUrl: '/perfil/editar' });
    await fireEvent.changeText(screen.getByTestId('edit-target'), '85');
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(screen.getByText(t.onboarding.errors.targetNotBelow)).toBeTruthy();
    expect(getProfile(db())?.targetWeightKg).toBe(80);
  });

  it('perfil de homem trocado para mulher: a pergunta de gestação vem em branco e é obrigatória', async () => {
    await setup({ sex: 'male' });
    await renderRouter('./src/app', { initialUrl: '/perfil/editar' });
    await fireEvent.press(screen.getByText(t.sex.female));
    expect(checked('edit-pregnant-no')).toBe(false);
    expect(checked('edit-pregnant-yes')).toBe(false);
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(screen.getByText(t.onboarding.errors.choose)).toBeTruthy();
    expect(getProfile(db())?.sex).toBe('male');
    await fireEvent.press(screen.getByTestId('edit-pregnant-no'));
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(getProfile(db())).toMatchObject({ sex: 'female', pregnantOrLactating: false });
  });

  it('ritmo gravado que não cabe mais na regra de 1% aparece corrigido e é o que se salva', async () => {
    // 90 kg → até 0,9 kg/sem: o 1,0 gravado vira 0,75.
    await setup({ weightKg: 90, weeklyRateKg: 1 });
    await renderRouter('./src/app', { initialUrl: '/perfil/editar' });
    expect(screen.queryByTestId('edit-rate-1')).toBeNull();
    expect(checked('edit-rate-0.75')).toBe(true);
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(getProfile(db())?.weeklyRateKg).toBe(0.75);
  });
});

describe('Perfil sem nenhuma pesagem', () => {
  it('mostra os dados e o aviso; informar o peso registra a primeira pesagem e libera o IMC', async () => {
    await setup({ weightKg: null });
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    expect(screen.getByTestId('profile-data')).toBeTruthy();
    expect(screen.getByTestId('profile-no-weight')).toBeTruthy();
    expect(screen.queryByTestId('bmi-card')).toBeNull();
    await fireEvent.press(screen.getByTestId('profile-edit'));
    expect(screen).toHavePathname('/perfil/editar');
    expect(value('edit-weight')).toBe('');
    await fireEvent.changeText(screen.getByTestId('edit-weight'), '88');
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(listWeights(db()).map((w) => [w.date, w.weightKg])).toEqual([[todayIso(), 88]]);
    expect(screen).toHavePathname('/perfil');
    expect(screen.getByTestId('bmi-card')).toBeTruthy();
    expect(screen.queryByTestId('profile-no-weight')).toBeNull();
  });
});
