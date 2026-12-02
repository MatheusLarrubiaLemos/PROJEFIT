/**
 * Formatação de números em pt-BR (vírgula decimal, ponto de milhar). Arredonda com a mesma regra
 * do motor (meio para longe do zero) antes de formatar.
 */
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

/** Lê número digitado em pt-BR ("1,80", "90.5", " 72 ") — `null` se não for número. */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(/\s/g, '').replace(',', '.');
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
