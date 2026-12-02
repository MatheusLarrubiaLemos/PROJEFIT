/**
 * Validação da pesagem (sanidade da digitação, não números de saúde).
 */
import { isValidIsoDate } from '@/core/age';
import type { IsoDate } from '@/core/types';
import { WEIGHT_RANGE_KG } from '@/features/onboarding/schemas';
import { parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';

export const WAIST_RANGE_CM = { min: 40, max: 250 } as const;
export const NOTE_MAX_LENGTH = 200;

export interface WeightFormValues {
  date: IsoDate;
  weight: string;
  waist: string;
  note: string;
}

export type WeightFormField = 'date' | 'weight' | 'waist' | 'note';

export type WeightFormResult =
  | {
      ok: true;
      value: { date: IsoDate; weightKg: number; waistCm: number | null; note: string | null };
    }
  | { ok: false; errors: Partial<Record<WeightFormField, string>> };

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/** Data até hoje; peso na faixa do app; cintura e observação opcionais. */
export function validateWeightForm(values: WeightFormValues, today: IsoDate): WeightFormResult {
  const errors: Partial<Record<WeightFormField, string>> = {};
  if (!isValidIsoDate(values.date)) errors.date = t.progress.errors.invalidDate;
  else if (values.date > today) errors.date = t.progress.errors.future;
  const weightKg = parseDecimal(values.weight);
  if (weightKg === null || !inRange(weightKg, WEIGHT_RANGE_KG)) {
    errors.weight = t.onboarding.errors.weight;
  }
  let waistCm: number | null = null;
  if (values.waist.trim() !== '') {
    waistCm = parseDecimal(values.waist);
    if (waistCm === null || !inRange(waistCm, WAIST_RANGE_CM))
      errors.waist = t.progress.errors.waist;
  }
  const note = values.note.trim();
  if (note.length > NOTE_MAX_LENGTH) errors.note = t.progress.errors.note;
  if (weightKg === null || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { date: values.date, weightKg, waistCm, note: note === '' ? null : note },
  };
}
