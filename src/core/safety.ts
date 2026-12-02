/**
 * Proteções de saúde (PLANO §5.3 e §10).
 */
import { addDays, daysBetween } from './age';
import { bmi as computeBmi, minTargetWeightKg, TARGET_BMI_MIN, TARGET_BMI_WARNING } from './bmi';
import type { Goal, IsoDate } from './types';
import { dailyAverages, type WeightPoint } from './weight-trend';

/** Idade mínima do app. */
export const MIN_AGE_YEARS = 18;

export function isAgeAllowed(ageYears: number): boolean {
  return Number.isFinite(ageYears) && ageYears >= MIN_AGE_YEARS;
}

export type LoseGoalBlock = 'underweight' | 'pregnant_or_lactating';

export interface GoalAvailability {
  lose: boolean;
  maintain: true;
  /** Por que "emagrecer" está indisponível. */
  loseBlockedBy: LoseGoalBlock | null;
  /** IMC entre 18,5 e < 25: "emagrecer" é permitido, com aviso "você já está na faixa saudável". */
  alreadyHealthyNotice: boolean;
}

/**
 * Objetivos disponíveis: IMC < 18,5 → "emagrecer" indisponível; gestante/lactante → só "manter"
 * (+ orientação profissional); IMC entre 18,5 e 24,9 → permitido com aviso.
 */
export function goalAvailability(input: {
  bmi: number;
  pregnantOrLactating: boolean;
}): GoalAvailability {
  const { bmi, pregnantOrLactating } = input;
  let loseBlockedBy: LoseGoalBlock | null = null;
  if (pregnantOrLactating) loseBlockedBy = 'pregnant_or_lactating';
  else if (bmi < TARGET_BMI_MIN) loseBlockedBy = 'underweight';
  return {
    lose: loseBlockedBy === null,
    maintain: true,
    loseBlockedBy,
    alreadyHealthyNotice: loseBlockedBy === null && bmi >= TARGET_BMI_MIN && bmi < 25,
  };
}

/** O objetivo pedido, ou "manter" se "emagrecer" estiver bloqueado. */
export function effectiveGoal(requested: Goal, availability: GoalAvailability): Goal {
  return requested === 'lose' && !availability.lose ? 'maintain' : requested;
}

export type TargetWeightError = 'below_min_bmi' | 'not_below_current';

export interface TargetWeightCheck {
  ok: boolean;
  error: TargetWeightError | null;
  /** IMC do peso-meta < 20: permitido com aviso. */
  lowBmiWarning: boolean;
  targetBmi: number;
  /** Menor peso-meta permitido (IMC 18,5, arredondado para cima em 0,1 kg). */
  minAllowedKg: number;
}

/**
 * Peso-meta: mínimo = IMC 18,5 arredondado para cima em 0,1 kg (o mesmo número mostrado na tela);
 * aviso se IMC < 20; precisa ser menor que o peso atual.
 */
export function checkTargetWeight(input: {
  targetKg: number;
  heightCm: number;
  currentKg: number;
}): TargetWeightCheck {
  const { targetKg, heightCm, currentKg } = input;
  const targetBmi = computeBmi(targetKg, heightCm);
  const minAllowedKg = minTargetWeightKg(heightCm);
  let error: TargetWeightError | null = null;
  if (targetKg < minAllowedKg) error = 'below_min_bmi';
  else if (targetKg >= currentKg) error = 'not_below_current';
  return {
    ok: error === null,
    error,
    lowBmiWarning: error === null && targetBmi < TARGET_BMI_WARNING,
    targetBmi,
    minAllowedKg,
  };
}

/** Perda real acima de 1,5% do peso por semana, por 2 semanas seguidas → procurar um profissional. */
export const RAPID_LOSS_PCT_PER_WEEK = 1.5;
/** Cada marco do alerta é a média das pesagens até 1 dia antes ou depois da data. */
export const RAPID_LOSS_ANCHOR_HALF_WINDOW_DAYS = 1;

/**
 * Alerta de perda rápida (§10), pelo peso REAL (médias do dia): compara os marcos de −14, −7 e
 * 0 dias (cada um = média das pesagens a até 1 dia da data, sem passar de `asOf`). Alerta se as
 * duas semanas tiverem perda > 1,5% cada. Sem pesagem perto de algum marco, não alerta.
 */
export function rapidLossAlert(entries: readonly WeightPoint[], asOf?: IsoDate): boolean {
  const daily = dailyAverages(entries);
  const last = daily[daily.length - 1];
  if (!last) return false;
  const ref = asOf ?? last.date;
  const anchor = (date: IsoDate): number | null => {
    const near = daily.filter((p) => {
      const offset = daysBetween(date, p.date);
      return (
        Math.abs(offset) <= RAPID_LOSS_ANCHOR_HALF_WINDOW_DAYS && daysBetween(p.date, ref) >= 0
      );
    });
    if (near.length === 0) return null;
    return near.reduce((sum, p) => sum + p.weightKg, 0) / near.length;
  };
  const w0 = anchor(addDays(ref, -14));
  const w1 = anchor(addDays(ref, -7));
  const w2 = anchor(ref);
  if (w0 === null || w1 === null || w2 === null) return false;
  const week1 = ((w0 - w1) / w0) * 100;
  const week2 = ((w1 - w2) / w1) * 100;
  return week1 > RAPID_LOSS_PCT_PER_WEEK && week2 > RAPID_LOSS_PCT_PER_WEEK;
}
