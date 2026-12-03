/**
 * Dados da tela de Nutrientes (§8.7): os itens do diário no período (o dia, ou os 7 dias que
 * terminam na data escolhida), prontos para o relatório do core.
 */
import { addDays } from '@/core/age';
import type { ReportItem } from '@/core/nutrient-report';
import type { IsoDate } from '@/core/types';
import { useDbQuery } from '@/db/live';
import { listLogBetween } from '@/db/repositories/log';
import type { LogEntry } from '@/db/schema';

export type ReportPeriod = 'day' | 'week';

export const WEEK_DAYS = 7;

/** Primeiro e último dia do período (a semana termina na data escolhida). */
export function periodRange(date: IsoDate, period: ReportPeriod): { from: IsoDate; to: IsoDate } {
  return { from: period === 'week' ? addDays(date, -(WEEK_DAYS - 1)) : date, to: date };
}

export function isReportPeriod(value: unknown): value is ReportPeriod {
  return value === 'day' || value === 'week';
}

export const toReportItem = (e: LogEntry): ReportItem => ({
  date: e.date,
  name: e.name,
  foodId: e.foodId,
  nutrients: e.nutrients,
});

/** Itens do período, refeitos quando o banco muda. */
export function useReportItems(date: IsoDate, period: ReportPeriod): ReportItem[] {
  const { from, to } = periodRange(date, period);
  const entries = useDbQuery((db) => listLogBetween(db, from, to), `${from}|${to}`);
  return entries.map(toReportItem);
}
