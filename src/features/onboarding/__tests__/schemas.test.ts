import { t } from '@/i18n';

import { previewDraft } from '../preview';
import { validateActivity, validateGoal, validatePersonal } from '../schemas';
import { EMPTY_DRAFT, type OnboardingDraft } from '../store';

const TODAY = '2026-12-02';
const personalA = {
  sex: 'male' as const,
  birthDate: '01/06/1996',
  heightCm: '180',
  weightKg: '90',
};

describe('dados pessoais', () => {
  it('válidos: converte a data e calcula a idade', () => {
    const r = validatePersonal(personalA, TODAY);
    expect(r).toEqual({
      ok: true,
      value: { sex: 'male', birthDate: '1996-06-01', ageYears: 30, heightCm: 180, weightKg: 90 },
    });
  });

  it.each([
    [{ birthDate: '31/02/1990' }, 'birthDate', t.onboarding.errors.birthInvalid],
    [{ birthDate: '1990-01-01' }, 'birthDate', t.onboarding.errors.birthInvalid],
    [{ birthDate: '01/01/2030' }, 'birthDate', t.onboarding.errors.birthFuture],
    [{ birthDate: '03/12/2008' }, 'birthDate', t.onboarding.errors.underAge],
    [{ birthDate: '01/01/1850' }, 'birthDate', t.onboarding.errors.tooOld],
    [{ heightCm: '50' }, 'heightCm', t.onboarding.errors.height],
    [{ heightCm: '1,80' }, 'heightCm', t.onboarding.errors.height],
    [{ weightKg: 'abc' }, 'weightKg', t.onboarding.errors.weight],
    [{ weightKg: '400' }, 'weightKg', t.onboarding.errors.weight],
  ])('%j → erro em %s', (patch, field, message) => {
    const r = validatePersonal({ ...personalA, ...patch }, TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field as keyof typeof r.errors]).toBe(message);
  });

  it('sexo não escolhido', () => {
    const r = validatePersonal({ ...personalA, sex: null }, TODAY);
    expect(r.ok ? null : r.errors.sex).toBe(t.onboarding.errors.sexRequired);
  });

  it('18 anos completos no dia do aniversário', () => {
    expect(validatePersonal({ ...personalA, birthDate: '02/12/2008' }, TODAY).ok).toBe(true);
  });
});

describe('objetivo, peso-meta e ritmo', () => {
  const body = { heightCm: 180, weightKg: 90 };
  const goalDraft = { goal: 'lose' as const, targetWeightKg: '80', weeklyRateKg: 0.5 as const };

  it('manter: sem peso-meta', () => {
    expect(validateGoal({ ...goalDraft, goal: 'maintain' }, body, false)).toEqual({
      ok: true,
      value: { goal: 'maintain', targetWeightKg: null, weeklyRateKg: 0.5 },
    });
  });

  it('emagrecer válido', () => {
    expect(validateGoal(goalDraft, body, false)).toEqual({
      ok: true,
      value: { goal: 'lose', targetWeightKg: 80, weeklyRateKg: 0.5 },
    });
  });

  it('bloqueios: sem escolha, IMC < 18,5, gestação, sem meta, abaixo do mínimo, não menor que o atual', () => {
    const errorOf = (r: ReturnType<typeof validateGoal>) => (r.ok ? null : r.errors);
    expect(errorOf(validateGoal({ ...goalDraft, goal: null }, body, false))?.goal).toBe(
      t.onboarding.errors.choose,
    );
    expect(errorOf(validateGoal(goalDraft, { heightCm: 180, weightKg: 56.7 }, false))?.goal).toBe(
      t.onboarding.goal.underweight,
    );
    expect(errorOf(validateGoal(goalDraft, body, true))?.goal).toBe(t.onboarding.goal.pregnant);
    expect(
      errorOf(validateGoal({ ...goalDraft, targetWeightKg: '' }, body, false))?.targetWeightKg,
    ).toBe(t.onboarding.errors.targetWeight);
    expect(
      errorOf(validateGoal({ ...goalDraft, targetWeightKg: '58' }, body, false))?.targetWeightKg,
    ).toBe(t.onboarding.errors.targetMin('60,0 kg'));
    expect(
      errorOf(validateGoal({ ...goalDraft, targetWeightKg: '95' }, body, false))?.targetWeightKg,
    ).toBe(t.onboarding.errors.targetNotBelow);
  });

  it('ritmo fora da regra de 1% cai para o maior permitido', () => {
    const r = validateGoal(
      { ...goalDraft, targetWeightKg: '55', weeklyRateKg: 1.0 },
      { heightCm: 165, weightKg: 60 },
      false,
    );
    expect(r.ok && r.value.weeklyRateKg).toBe(0.5);
  });

  it('atividade', () => {
    expect(validateActivity('active')).toEqual({ ok: true, value: 'active' });
    expect(validateActivity(null)).toEqual({
      ok: false,
      errors: { activityLevel: t.onboarding.errors.choose },
    });
  });
});

describe('prévia do resumo', () => {
  const draftA: OnboardingDraft = {
    ...EMPTY_DRAFT,
    ...personalA,
    pregnantOrLactating: false,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: '80',
    weeklyRateKg: 0.5,
  };

  it('caso A: meta 2.550 kcal com EER 2023 e preset equilibrado', () => {
    const p = previewDraft(draftA, TODAY);
    expect(p?.targets.calories.kcal).toBe(2550);
    expect(p?.profileInput).toMatchObject({ energyMethod: 'eer2023', macroPreset: 'balanced' });
  });

  it('incompleto → null; gestante → só manter', () => {
    expect(previewDraft(EMPTY_DRAFT, TODAY)).toBeNull();
    expect(previewDraft({ ...draftA, activityLevel: null }, TODAY)).toBeNull();
    expect(previewDraft({ ...draftA, targetWeightKg: '' }, TODAY)).toBeNull();
    const pregnant = previewDraft(
      {
        ...draftA,
        sex: 'female',
        heightCm: '165',
        weightKg: '78',
        pregnantOrLactating: true,
        goal: 'maintain',
      },
      TODAY,
    );
    expect(pregnant?.pregnantOrLactating).toBe(true);
    expect(pregnant?.targets.calories.flags.maintenanceOnly).toBe(true);
  });
});
