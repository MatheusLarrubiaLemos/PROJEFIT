import { eq } from 'drizzle-orm';

import { nowIso } from '../ids';
import { profile, type NewProfile, type ProfileRow } from '../schema';
import type { AppDb } from '../types';

const PROFILE_ID = 1;

export type ProfileInput = Omit<NewProfile, 'id' | 'createdAt' | 'updatedAt'>;

export function getProfile(db: AppDb): ProfileRow | undefined {
  return db.select().from(profile).where(eq(profile.id, PROFILE_ID)).get();
}

/** Perfil completo com os padrões do plano; opcional ausente vira `null` (substituição total). */
function fullProfile(input: ProfileInput) {
  return {
    sex: input.sex,
    birthDate: input.birthDate,
    heightCm: input.heightCm,
    activityLevel: input.activityLevel,
    goal: input.goal,
    targetWeightKg: input.targetWeightKg ?? null,
    weeklyRateKg: input.weeklyRateKg ?? 0.5,
    energyMethod: input.energyMethod ?? 'eer2023',
    macroPreset: input.macroPreset ?? 'balanced',
    customMacros: input.customMacros ?? null,
    pregnantOrLactating: input.pregnantOrLactating ?? false,
    maintenanceOverrideKcal: input.maintenanceOverrideKcal ?? null,
    waterGoalMl: input.waterGoalMl ?? null,
    autoLogScans: input.autoLogScans ?? false,
    mealsConfig: input.mealsConfig,
    consentAt: input.consentAt ?? null,
  };
}

/** Cria ou substitui o perfil (linha única). Para mudar só alguns campos, use `updateProfile`. */
export function saveProfile(db: AppDb, input: ProfileInput): ProfileRow {
  const now = nowIso();
  const data = fullProfile(input);
  return db
    .insert(profile)
    .values({ ...data, id: PROFILE_ID, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: profile.id, set: { ...data, updatedAt: now } })
    .returning()
    .get();
}

export function updateProfile(db: AppDb, patch: Partial<ProfileInput>): ProfileRow | undefined {
  return db
    .update(profile)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(profile.id, PROFILE_ID))
    .returning()
    .get();
}
