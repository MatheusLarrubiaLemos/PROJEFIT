/**
 * Validação do onboarding e da edição do perfil (§8.2) com zod. Os números e limites de saúde
 * vêm de src/core (idade mínima, IMC do peso-meta); aqui só a forma dos campos.
 */
import { z } from 'zod';

import { ageOnDate, isValidIsoDate } from '@/core/age';
import { bmi as computeBmi } from '@/core/bmi';
import { checkTargetWeight, goalAvailability, isAgeAllowed } from '@/core/safety';
import { clampWeeklyRate } from '@/core/targets';
import type { ActivityLevel, Goal, IsoDate, Sex, WeeklyRateKg } from '@/core/types';
import { brDateToIso, formatKg, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';

import type { OnboardingDraft } from './store';

/** Faixas aceitas nos campos (sanidade da digitação, não números de saúde). */
export const HEIGHT_RANGE_CM = { min: 120, max: 230 } as const;
export const WEIGHT_RANGE_KG = { min: 30, max: 300 } as const;
export const MAX_AGE_YEARS = 120;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export interface PersonalData {
  sex: Sex;
  birthDate: IsoDate;
  ageYears: number;
  heightCm: number;
  weightKg: number;
}

function numberField(range: { min: number; max: number }, message: string) {
  return z.string().transform((text, ctx) => {
    const value = parseDecimal(text);
    if (value === null || value < range.min || value > range.max) {
      ctx.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return value;
  });
}

export function personalSchema(today: IsoDate) {
  return z
    .object({
      sex: z.enum(['male', 'female'], { message: t.onboarding.errors.sexRequired }),
      birthDate: z.string().transform((text, ctx) => {
        const iso = brDateToIso(text);
        if (!iso || !isValidIsoDate(iso)) {
          ctx.addIssue({ code: 'custom', message: t.onboarding.errors.birthInvalid });
          return z.NEVER;
        }
        if (iso > today) {
          ctx.addIssue({ code: 'custom', message: t.onboarding.errors.birthFuture });
          return z.NEVER;
        }
        const age = ageOnDate(iso, today);
        if (!isAgeAllowed(age)) {
          ctx.addIssue({ code: 'custom', message: t.onboarding.errors.underAge });
          return z.NEVER;
        }
        if (age > MAX_AGE_YEARS) {
          ctx.addIssue({ code: 'custom', message: t.onboarding.errors.tooOld });
          return z.NEVER;
        }
        return iso;
      }),
      heightCm: numberField(HEIGHT_RANGE_CM, t.onboarding.errors.height),
      weightKg: numberField(WEIGHT_RANGE_KG, t.onboarding.errors.weight),
    })
    .transform((v) => ({ ...v, ageYears: ageOnDate(v.birthDate, today) }));
}

type Result<T, K extends string> = { ok: true; value: T } | { ok: false; errors: FieldErrors<K> };

function toErrors<K extends string>(error: z.ZodError): FieldErrors<K> {
  const errors: FieldErrors<K> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as K | undefined;
    if (key !== undefined && errors[key] === undefined) errors[key] = issue.message;
  }
  return errors;
}

export type PersonalField = 'sex' | 'birthDate' | 'heightCm' | 'weightKg';

export function validatePersonal(
  draft: Pick<OnboardingDraft, 'sex' | 'birthDate' | 'heightCm' | 'weightKg'>,
  today: IsoDate,
): Result<PersonalData, PersonalField> {
  const parsed = personalSchema(today).safeParse({
    sex: draft.sex ?? undefined,
    birthDate: draft.birthDate,
    heightCm: draft.heightCm,
    weightKg: draft.weightKg,
  });
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, errors: toErrors<PersonalField>(parsed.error) };
}

export interface GoalData {
  goal: Goal;
  targetWeightKg: number | null;
  weeklyRateKg: WeeklyRateKg;
}

export type GoalField = 'goal' | 'targetWeightKg' | 'weeklyRateKg';

/** Objetivo já gravado no perfil (só na edição). */
export interface SavedGoal {
  goal: Goal;
  targetWeightKg: number | null;
}

/**
 * Objetivo, peso-meta e ritmo: "emagrecer" respeita a disponibilidade (IMC < 18,5 e gestação →
 * só manter); peso-meta com IMC ≥ 18,5 (mínimo arredondado) e menor que o peso atual; ritmo só
 * entre os permitidos pela regra de 1% (o maior permitido, se o escolhido passar dela).
 *
 * Na edição (`saved`), um "emagrecer" já gravado não é barrado de novo, e o mesmo peso-meta pode
 * já ter sido alcançado: o motor passa a manter o peso e avisa (§5). Assim, editar outro campo
 * nunca trava por causa deles. Escolher "emagrecer" agora, ou um peso-meta novo, segue as regras.
 */
export function validateGoal(
  draft: Pick<OnboardingDraft, 'goal' | 'targetWeightKg' | 'weeklyRateKg'>,
  personal: Pick<PersonalData, 'heightCm' | 'weightKg'>,
  pregnantOrLactating: boolean,
  saved?: SavedGoal,
): Result<GoalData, GoalField> {
  const availability = goalAvailability({
    bmi: computeBmi(personal.weightKg, personal.heightCm),
    pregnantOrLactating,
  });
  if (draft.goal === null) return { ok: false, errors: { goal: t.onboarding.errors.choose } };
  if (draft.goal === 'maintain') {
    return {
      ok: true,
      value: { goal: 'maintain', targetWeightKg: null, weeklyRateKg: draft.weeklyRateKg },
    };
  }
  const keepsLose = saved?.goal === 'lose';
  if (!availability.lose && !keepsLose) {
    return {
      ok: false,
      errors: {
        goal:
          availability.loseBlockedBy === 'underweight'
            ? t.onboarding.goal.underweight
            : t.onboarding.goal.pregnant,
      },
    };
  }
  const target = parseDecimal(draft.targetWeightKg);
  if (target === null)
    return { ok: false, errors: { targetWeightKg: t.onboarding.errors.targetWeight } };
  const check = checkTargetWeight({
    targetKg: target,
    heightCm: personal.heightCm,
    currentKg: personal.weightKg,
  });
  if (check.error === 'below_min_bmi') {
    return {
      ok: false,
      errors: { targetWeightKg: t.onboarding.errors.targetMin(formatKg(check.minAllowedKg)) },
    };
  }
  const keepsTarget = keepsLose && target === saved.targetWeightKg;
  if (check.error === 'not_below_current' && !keepsTarget) {
    return { ok: false, errors: { targetWeightKg: t.onboarding.errors.targetNotBelow } };
  }
  const rate = clampWeeklyRate(draft.weeklyRateKg, personal.weightKg);
  return { ok: true, value: { goal: 'lose', targetWeightKg: target, weeklyRateKg: rate } };
}

/** Nível de atividade escolhido (ou erro). */
export function validateActivity(
  level: ActivityLevel | null,
): Result<ActivityLevel, 'activityLevel'> {
  return level
    ? { ok: true, value: level }
    : { ok: false, errors: { activityLevel: t.onboarding.errors.choose } };
}
