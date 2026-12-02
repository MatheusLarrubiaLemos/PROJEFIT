/**
 * Fase 3 — Definição de pronto: os casos A e B digitados no app mostram exatamente os números da
 * §5.8; os casos C, D, E e F se comportam como esperado. O app real é renderizado em memória
 * (expo-router/testing-library) sobre um banco sql.js com as mesmas migrations.
 */
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { getProfile } from '@/db/repositories/profile';
import { listWeights } from '@/db/repositories/weights';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { useOnboarding } from '@/features/onboarding/store';
import { t } from '@/i18n';

let mockDb: AppDb | null = null;
jest.mock('@/db/database-provider', () => ({
  DatabaseProvider: ({ children }: PropsWithChildren) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DbContext } = require('@/db/db-context');
    return <DbContext.Provider value={mockDb}>{children}</DbContext.Provider>;
  },
}));

beforeEach(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
  useOnboarding.getState().reset();
});

/** Data de nascimento que dá exatamente `age` anos em qualquer dia do ano corrente. */
function birthFor(age: number): string {
  return `01/01/${new Date().getFullYear() - age}`;
}

const text = (testID: string) => {
  const node = screen.getByTestId(testID);
  const children = node.props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children);
};

async function fillPersonal(p: {
  sex: 'male' | 'female';
  age: number;
  height: string;
  weight: string;
}) {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen).toHavePathname('/boas-vindas');
  await fireEvent.press(screen.getByText(t.onboarding.welcome.start));
  expect(screen).toHavePathname('/dados');
  await fireEvent.press(screen.getByTestId(`sex-${p.sex}`));
  await fireEvent.changeText(screen.getByTestId('birth-date'), birthFor(p.age));
  await fireEvent.changeText(screen.getByTestId('height'), p.height);
  await fireEvent.changeText(screen.getByTestId('weight'), p.weight);
  await fireEvent.press(screen.getByTestId('personal-continue'));
}

async function chooseActivityAndGoal(p: {
  sex: 'male' | 'female';
  activity: string;
  goal: 'lose' | 'maintain';
  target?: string;
  rate?: number;
}) {
  expect(screen).toHavePathname('/atividade');
  // Homens pulam a gestação: 6 etapas, sem buraco na numeração.
  expect(screen.getByText(p.sex === 'male' ? 'Etapa 3 de 6' : 'Etapa 4 de 7')).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`activity-${p.activity}`));
  await fireEvent.press(screen.getByTestId('activity-continue'));
  expect(screen).toHavePathname('/objetivo');
  await fireEvent.press(screen.getByTestId(`goal-${p.goal}`));
  if (p.target) await fireEvent.changeText(screen.getByTestId('target-weight'), p.target);
  if (p.rate) await fireEvent.press(screen.getByTestId(`rate-${p.rate}`));
  await fireEvent.press(screen.getByTestId('goal-continue'));
}

const legendHas = (fragment: string) =>
  expect(screen.getAllByText(new RegExp(fragment)).length).toBeGreaterThan(0);

describe('Caso A — H, 30 anos, 180 cm, 90 kg, pouco ativo, perder 0,5 kg/sem', () => {
  it('resumo com os números da §5.8 e conclusão grava perfil + pesagem', async () => {
    await fillPersonal({ sex: 'male', age: 30, height: '180', weight: '90' });
    await chooseActivityAndGoal({
      sex: 'male',
      activity: 'low_active',
      goal: 'lose',
      target: '80',
      rate: 0.5,
    });
    expect(screen).toHavePathname('/resumo');

    expect(text('bmi-value')).toBe('27,8');
    expect(text('bmi-class')).toBe('Sobrepeso (pré-obesidade)');
    expect(screen.getByTestId('bmi-above-banner')).toBeTruthy();
    expect(
      screen.getByText(
        'Pela classificação da OMS, você está acima do peso (IMC 27,8 — Sobrepeso).',
      ),
    ).toBeTruthy();
    expect(text('bmi-healthy-range')).toContain('59,9 kg a 80,7 kg');
    expect(text('bmi-gap')).toContain('9,3 kg acima');
    expect(text('targets-kcal')).toBe('2.550');
    legendHas('159 g');
    legendHas('287 g');
    legendHas('85 g');
    legendHas('pelo menos 38 g');
    legendHas('menos de 28,3 g');
    legendHas('menos de 63,8 g');
    legendHas('menos de 2,83 g');
    legendHas('menos de 2.000 mg');
    legendHas('EER 2023');

    await fireEvent.press(screen.getByTestId('summary-continue'));
    expect(screen).toHavePathname('/consentimento');
    await fireEvent.press(screen.getByTestId('consent-finish')); // desabilitado sem o aceite
    expect(getProfile(mockDb as AppDb)).toBeUndefined();
    await fireEvent.press(screen.getByTestId('consent-checkbox'));
    await fireEvent.press(screen.getByTestId('consent-finish'));

    const db = mockDb as AppDb;
    expect(getProfile(db)).toMatchObject({
      sex: 'male',
      heightCm: 180,
      activityLevel: 'low_active',
      goal: 'lose',
      targetWeightKg: 80,
      weeklyRateKg: 0.5,
      energyMethod: 'eer2023',
      macroPreset: 'balanced',
    });
    expect(getProfile(db)?.consentAt).toBeTruthy();
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([90]);
    expect(screen).toHavePathname('/');
  });
});

describe('Caso B — M, 45 anos, 165 cm, 78 kg, inativa, perder 0,5 kg/sem', () => {
  it('resumo com os números da §5.8', async () => {
    await fillPersonal({ sex: 'female', age: 45, height: '165', weight: '78' });
    expect(screen).toHavePathname('/gestacao');
    await fireEvent.press(screen.getByTestId('pregnant-no'));
    await fireEvent.press(screen.getByTestId('pregnancy-continue'));
    await chooseActivityAndGoal({
      sex: 'female',
      activity: 'inactive',
      goal: 'lose',
      target: '65',
      rate: 0.5,
    });
    expect(screen).toHavePathname('/resumo');
    expect(text('bmi-value')).toBe('28,7');
    expect(text('bmi-class')).toBe('Sobrepeso (pré-obesidade)');
    expect(text('bmi-healthy-range')).toContain('50,4 kg a 67,8 kg');
    expect(text('bmi-gap')).toContain('10,2 kg acima');
    expect(text('targets-kcal')).toBe('1.580');
    legendHas('99 g');
    legendHas('178 g');
    legendHas('53 g');
    legendHas('pelo menos 25 g');
  });
});

describe('Caso C — M, 18 anos, 160 cm, 55 kg, pouco ativa, perder 0,25 kg/sem', () => {
  it('equação 14–18 (meta 1.900), IMC 21,5 Peso normal e aviso de faixa saudável', async () => {
    await fillPersonal({ sex: 'female', age: 18, height: '160', weight: '55' });
    await fireEvent.press(screen.getByTestId('pregnant-no'));
    await fireEvent.press(screen.getByTestId('pregnancy-continue'));
    expect(screen).toHavePathname('/atividade');
    await fireEvent.press(screen.getByTestId('activity-low_active'));
    await fireEvent.press(screen.getByTestId('activity-continue'));
    await fireEvent.press(screen.getByTestId('goal-lose'));
    expect(screen.getByTestId('already-healthy')).toBeTruthy();
    expect(screen.queryByTestId('rate-0.75')).toBeNull(); // regra de 1%: até 0,55 kg/sem
    await fireEvent.changeText(screen.getByTestId('target-weight'), '52');
    await fireEvent.press(screen.getByTestId('rate-0.25'));
    await fireEvent.press(screen.getByTestId('goal-continue'));
    expect(screen).toHavePathname('/resumo');
    expect(text('bmi-value')).toBe('21,5');
    expect(text('bmi-class')).toBe('Peso normal');
    expect(screen.queryByTestId('bmi-above-banner')).toBeNull();
    expect(text('targets-kcal')).toBe('1.900');
  });
});

describe('Caso D — 17 anos', () => {
  it('onboarding bloqueado ("app para maiores de 18")', async () => {
    await fillPersonal({ sex: 'male', age: 17, height: '175', weight: '70' });
    expect(screen).toHavePathname('/dados');
    expect(screen.getByText(t.onboarding.errors.underAge)).toBeTruthy();
  });
});

describe('Caso E — IMC 17,5', () => {
  it('objetivo "emagrecer" indisponível', async () => {
    await fillPersonal({ sex: 'male', age: 30, height: '180', weight: '56,7' });
    await fireEvent.press(screen.getByTestId('activity-active'));
    await fireEvent.press(screen.getByTestId('activity-continue'));
    expect(screen).toHavePathname('/objetivo');
    const lose = screen.getByTestId('goal-lose');
    expect(lose.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText(t.onboarding.goal.underweight)).toBeTruthy();
    await fireEvent.press(lose);
    await fireEvent.press(screen.getByTestId('goal-continue'));
    expect(screen).toHavePathname('/objetivo'); // nada escolhido
  });
});

describe('Caso F — caso A escolhendo peso-meta 58 kg', () => {
  it('bloqueado, com o mínimo permitido de 60,0 kg', async () => {
    await fillPersonal({ sex: 'male', age: 30, height: '180', weight: '90' });
    await chooseActivityAndGoal({
      sex: 'male',
      activity: 'low_active',
      goal: 'lose',
      target: '58',
    });
    expect(screen).toHavePathname('/objetivo');
    expect(screen.getByText(t.onboarding.errors.targetMin('60,0 kg'))).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('target-weight'), '60');
    await fireEvent.press(screen.getByTestId('goal-continue'));
    expect(screen).toHavePathname('/resumo');
  });
});

describe('Gestação depois de trocar o sexo', () => {
  it('Homem → voltar → Mulher: a pergunta aparece sem resposta e o Continuar fica bloqueado', async () => {
    await fillPersonal({ sex: 'male', age: 30, height: '165', weight: '70' });
    expect(screen).toHavePathname('/atividade');
    await act(() => router.back());
    expect(screen).toHavePathname('/dados');
    await fireEvent.press(screen.getByTestId('sex-female'));
    await fireEvent.press(screen.getByTestId('personal-continue'));
    expect(screen).toHavePathname('/gestacao');
    const state = (id: string) =>
      screen.getByTestId(id).props.accessibilityState as { checked?: boolean; disabled?: boolean };
    expect(state('pregnant-no').checked).toBe(false);
    expect(state('pregnant-yes').checked).toBe(false);
    expect(state('pregnancy-continue').disabled).toBe(true);
  });
});

describe('Ritmo pela regra de 1%', () => {
  it('45 kg: só 0,25 kg/sem é permitido, e ele aparece marcado (não o 0,5 padrão)', async () => {
    await fillPersonal({ sex: 'male', age: 30, height: '150', weight: '45' });
    await fireEvent.press(screen.getByTestId('activity-low_active'));
    await fireEvent.press(screen.getByTestId('activity-continue'));
    await fireEvent.press(screen.getByTestId('goal-lose'));
    await fireEvent.changeText(screen.getByTestId('target-weight'), '42');
    expect(screen.queryByTestId('rate-0.5')).toBeNull();
    const rate = screen.getByTestId('rate-0.25').props.accessibilityState as { checked?: boolean };
    expect(rate.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('goal-continue'));
    expect(screen).toHavePathname('/resumo');
    expect(useOnboarding.getState().draft.weeklyRateKg).toBe(0.25);
  });
});
