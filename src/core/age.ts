/**
 * Datas de calendário ('YYYY-MM-DD') e idade em anos completos (PLANO §5.0).
 * Tudo em UTC para não depender do fuso do aparelho: as datas já chegam no fuso local.
 */
import type { IsoDate } from './types';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

/** Lê 'YYYY-MM-DD' e confere se a data existe no calendário (ex.: 2026-02-30 é inválida). */
export function parseIsoDate(date: IsoDate): DateParts {
  const match = ISO_DATE.exec(date);
  if (!match) throw new RangeError(`Data inválida (use AAAA-MM-DD): ${date}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new RangeError(`Data inexistente: ${date}`);
  }
  return { year, month, day };
}

export function isValidIsoDate(date: string): boolean {
  try {
    parseIsoDate(date);
    return true;
  } catch {
    return false;
  }
}

function toUtcMs(date: IsoDate): number {
  const { year, month, day } = parseIsoDate(date);
  return Date.UTC(year, month - 1, day);
}

/** Formata partes de data como 'YYYY-MM-DD'. */
export function formatIsoDate({ year, month, day }: DateParts): IsoDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Dias de `from` até `to` (negativo se `to` for antes). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(toUtcMs(date) + days * MS_PER_DAY);
  return formatIsoDate({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  });
}

/**
 * Anda `days` a partir de `date`, mas para em `anchor` se o passo o cruzar. Com passo de 1 dia nunca
 * cruza; com 7 (semana em Nutrientes, §8.7), as setas sempre voltam à semana que termina hoje,
 * mesmo depois de escolher um dia no calendário.
 */
export function stepDate(date: IsoDate, days: number, anchor: IsoDate): IsoDate {
  const next = addDays(date, days);
  const crosses = (date < anchor && next > anchor) || (date > anchor && next < anchor);
  return crosses ? anchor : next;
}

/**
 * Idade em anos completos na data `onDate`.
 * Nascidos em 29/02 completam ano em 01/03 nos anos não bissextos.
 */
export function ageOnDate(birthDate: IsoDate, onDate: IsoDate): number {
  const birth = parseIsoDate(birthDate);
  const on = parseIsoDate(onDate);
  let age = on.year - birth.year;
  if (on.month < birth.month || (on.month === birth.month && on.day < birth.day)) age -= 1;
  if (age < 0) throw new RangeError(`Nascimento (${birthDate}) depois da data (${onDate})`);
  return age;
}
