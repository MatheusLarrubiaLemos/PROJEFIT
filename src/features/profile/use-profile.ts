import { ageOnDate } from '@/core/age';
import { computeDailyTargets, type DailyTargets } from '@/core/daily-targets';
import { useDbQuery } from '@/db/live';
import { getProfile } from '@/db/repositories/profile';
import { latestWeight } from '@/db/repositories/weights';
import type { ProfileRow, WeightEntry } from '@/db/schema';
import { useToday } from '@/ui/hooks/use-today';

import { toProfileInput } from './profile-input';

export function useProfile(): ProfileRow | undefined {
  return useDbQuery((db) => getProfile(db));
}

export function useLatestWeight(): WeightEntry | undefined {
  return useDbQuery((db) => latestWeight(db));
}

export interface ProfileOverview {
  profile: ProfileRow;
  ageYears: number;
  /** Última pesagem; `null` se ainda não houver nenhuma. */
  weightKg: number | null;
  /** Metas do dia; `null` sem pesagem (o IMC e as metas dependem do peso). */
  targets: DailyTargets | null;
}

/**
 * Perfil + última pesagem + metas do dia, recalculadas a cada mudança no banco (nova pesagem,
 * edição do perfil) e quando a data muda (aniversário muda a faixa de DRI e a equação) — §5.0.
 */
export function useProfileOverview(): ProfileOverview | null {
  const profile = useProfile();
  const weight = useLatestWeight();
  const today = useToday();
  if (!profile) return null;
  const weightKg = weight?.weightKg ?? null;
  return {
    profile,
    ageYears: ageOnDate(profile.birthDate, today),
    weightKg,
    targets:
      weightKg !== null ? computeDailyTargets(toProfileInput(profile), weightKg, today) : null,
  };
}
