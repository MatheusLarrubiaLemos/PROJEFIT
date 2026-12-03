/**
 * Formatação de números em pt-BR (vírgula decimal, ponto de milhar). Arredonda com a mesma regra
 * do motor (meio para longe do zero) antes de formatar.
 */
import { addDays } from '@/core/age';
import type { IsoDate } from '@/core/types';
import { roundTo } from '@/core/units';

const formatters = new Map<number, Intl.NumberFormat>();

function formatter(decimals: number): Intl.NumberFormat {
  let f = formatters.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(decimals, f);
  }
  return f;
}

export function formatNumber(value: number, decimals = 0): string {
  return formatter(decimals).format(roundTo(value, decimals));
}

/** Até `maxDecimals` casas, sem zeros à direita ("0,9", "1,25", "8"). */
export function formatNumberTrim(value: number, maxDecimals: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: maxDecimals }).format(
    roundTo(value, maxDecimals),
  );
}

export const formatKg = (kg: number, decimals = 1) => `${formatNumber(kg, decimals)} kg`;
export const formatKcal = (kcal: number) => `${formatNumber(kcal, 0)} kcal`;
export const formatGrams = (g: number, decimals = 0) => `${formatNumber(g, decimals)} g`;
export const formatPct = (pct: number, decimals = 0) => `${formatNumber(pct, decimals)}%`;

/**
 * Número para preencher um campo editável: a escrita mais curta que volta exatamente ao mesmo
 * número ("175,5", "89,45", "80"), sem separador de milhar. Salvar sem mexer não muda o valor.
 */
export function formatInputNumber(value: number): string {
  return String(value).replace('.', ',');
}

/**
 * Lê número digitado em pt-BR — `null` se não for número. Vírgula é a casa decimal ("1,80");
 * ponto também vale como decimal ("90.5"), exceto no formato de milhar do pt-BR ("1.500" = 1500,
 * "1.500,5" = 1500,5), que é como as mensagens do app escrevem os limites.
 */
export function parseDecimal(text: string): number | null {
  const compact = text.trim().replace(/\s/g, '');
  const thousands = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(compact);
  const normalized = (thousands ? compact.replace(/\./g, '') : compact).replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

/** 'DD/MM/AAAA' → 'AAAA-MM-DD' (sem validar o calendário). */
export function brDateToIso(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** 'AAAA-MM-DD' → 'DD/MM/AAAA'. */
export function isoToBrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** Máscara de digitação de data: só dígitos, com barras automáticas (até DD/MM/AAAA). */
export function maskBrDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

const WEEKDAYS_SHORT = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
export const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

function parts(iso: IsoDate): { y: number; m: number; d: number; weekday: number } {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return { y, m, d, weekday: new Date(y, m - 1, d).getDay() };
}

/** "Hoje", "Ontem", "Amanhã" ou "ter., 1 de dez." (com o ano se não for o ano de hoje). */
export function formatDayLabel(iso: IsoDate, today: IsoDate): string {
  if (iso === today) return 'Hoje';
  if (iso === addDays(today, -1)) return 'Ontem';
  if (iso === addDays(today, 1)) return 'Amanhã';
  const { y, m, d, weekday } = parts(iso);
  const month = MONTHS[m - 1]?.slice(0, 3) ?? '';
  const year = y === parts(today).y ? '' : ` de ${y}`;
  return `${WEEKDAYS_SHORT[weekday]} ${d} de ${month}.${year}`;
}

/** Data por extenso para leitores de tela: "terça-feira, 1 de dezembro de 2026". */
export function formatLongDate(iso: IsoDate): string {
  const names = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ];
  const { y, m, d, weekday } = parts(iso);
  return `${names[weekday]}, ${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** Data curta para eixos de gráfico: "1 nov", "15 dez". */
export function formatShortDate(iso: IsoDate): string {
  const { m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]?.slice(0, 3) ?? ''}`;
}
