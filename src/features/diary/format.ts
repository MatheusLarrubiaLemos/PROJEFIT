import type { LogEntry } from '@/db/schema';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';

import { isQuickAdd } from './actions';

export const formatKcalValue = (kcal: number | undefined): string =>
  kcal === undefined ? t.diary.unknownKcal : `${formatNumber(kcal, 0)} kcal`;

/** "50 g", "7,5 g", "200 mL": inteiros sem casas, o resto com uma. */
export function formatAmount(amount: number, basis: 'g' | 'ml'): string {
  return `${formatNumber(amount, Number.isInteger(amount) ? 0 : 1)} ${basis === 'ml' ? 'mL' : 'g'}`;
}

/** "50 g", "1 unidade (50 g)" ou "adição rápida". */
export function formatPortion(
  entry: Pick<LogEntry, 'amount' | 'unit' | 'servingLabel' | 'source'>,
): string {
  if (isQuickAdd(entry)) return t.diary.quickPortion;
  const amount = formatAmount(entry.amount, entry.unit);
  return entry.servingLabel ? `${entry.servingLabel} (${amount})` : amount;
}

/** Gramas para as legendas: sem casas, "?" quando desconhecido. */
export const formatGramsShort = (g: number | undefined): string =>
  g === undefined ? '?' : formatNumber(g, 0);
