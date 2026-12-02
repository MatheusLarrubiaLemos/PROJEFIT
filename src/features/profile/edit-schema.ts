import { z } from 'zod';

import type { ActivityLevel, IsoDate, WeeklyRateKg } from '@/core/types';
import {
  validateGoal,
  validatePersonal,
  type GoalData,
  type PersonalData,
  type SavedGoal,
} from '@/features/onboarding/schemas';
import { t } from '@/i18n';

/** Valores do formulário de edição (texto como digitado). */
export interface ProfileEditValues {
  sex: 'male' | 'female';
  birthDate: string;
  heightCm: string;
  weightKg: string;
  activityLevel: ActivityLevel;
  /** `null` = ainda sem resposta (ex.: o perfil era de homem e o sexo mudou para mulher). */
  pregnantOrLactating: boolean | null;
  goal: 'lose' | 'maintain';
  targetWeightKg: string;
  weeklyRateKg: WeeklyRateKg;
}

export interface ProfileEditResult {
  personal: PersonalData;
  activityLevel: ActivityLevel;
  pregnantOrLactating: boolean;
  goal: GoalData;
}

/**
 * Mesmas regras do onboarding (§8.2), num único formulário (react-hook-form + zod). `saved` é o
 * objetivo gravado: mantê-lo não trava a edição de outros campos (ver `validateGoal`).
 */
export function profileEditSchema(today: IsoDate, saved?: SavedGoal) {
  return z
    .object({
      sex: z.enum(['male', 'female']),
      birthDate: z.string(),
      heightCm: z.string(),
      weightKg: z.string(),
      activityLevel: z.enum(['inactive', 'low_active', 'active', 'very_active']),
      pregnantOrLactating: z.boolean().nullable(),
      goal: z.enum(['lose', 'maintain']),
      targetWeightKg: z.string(),
      weeklyRateKg: z.union([z.literal(0.25), z.literal(0.5), z.literal(0.75), z.literal(1)]),
    })
    .transform((v, ctx): ProfileEditResult => {
      const personal = validatePersonal(v, today);
      if (!personal.ok) {
        for (const [path, message] of Object.entries(personal.errors)) {
          ctx.addIssue({ code: 'custom', path: [path], message });
        }
        return z.NEVER;
      }
      // A pergunta de gestação/lactação (§5) precisa de resposta explícita para mulheres.
      if (personal.value.sex === 'female' && v.pregnantOrLactating === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['pregnantOrLactating'],
          message: t.onboarding.errors.choose,
        });
        return z.NEVER;
      }
      const pregnant = personal.value.sex === 'female' && v.pregnantOrLactating === true;
      const goal = validateGoal(v, personal.value, pregnant, saved);
      if (!goal.ok) {
        for (const [path, message] of Object.entries(goal.errors)) {
          ctx.addIssue({ code: 'custom', path: [path], message });
        }
        return z.NEVER;
      }
      return {
        personal: personal.value,
        activityLevel: v.activityLevel,
        pregnantOrLactating: pregnant,
        goal: goal.value,
      };
    });
}
