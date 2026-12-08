/**
 * Exportar CSV (§8.8): diário e pesagens, do jeito que estão gravados (nenhum número é
 * recalculado). Separador ";" e vírgula decimal, como o Excel e o Planilhas em pt-BR esperam;
 * começa com o BOM do UTF-8 para os acentos abrirem certos.
 */
import { NUTRIENT_CODES, NUTRIENTS } from '@/core/nutrients';
import type { LogEntry, WeightEntry } from '@/db/schema';
import { t } from '@/i18n';

const BOM = '\uFEFF';
const SEP = ';';

/**
 * Célula: entre aspas quando tem separador, aspas ou quebra de linha. Nomes vêm do Open Food
 * Facts, da IA e da pessoa: um texto que pareça fórmula não pode virar fórmula na planilha.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  // Texto que começa como fórmula (=, +, -, @, tab) vira texto puro na planilha (apóstrofo).
  const text =
    typeof value === 'number' ? csvNumber(value) : /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Número com vírgula decimal, sem separador de milhar, até 3 casas. */
export function csvNumber(value: number): string {
  return String(Number(value.toFixed(3))).replace('.', ',');
}

function toCsv(header: readonly string[], rows: readonly (string | number | null | undefined)[][]) {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(SEP));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

export function diaryCsv(entries: readonly LogEntry[]): string {
  const c = t.data.csv;
  const header = [
    c.date,
    c.meal,
    c.food,
    c.brand,
    c.amount,
    c.unit,
    c.serving,
    c.source,
    ...NUTRIENT_CODES.map((code) => `${t.nutrients[code]} (${NUTRIENTS[code].unit})`),
  ];
  const sorted = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  const rows = sorted.map((e) => [
    e.date,
    t.diary.meals[e.meal],
    e.name,
    e.brand,
    e.amount,
    e.unit === 'ml' ? 'mL' : 'g',
    e.servingLabel,
    e.source,
    ...NUTRIENT_CODES.map((code) => e.nutrients[code]),
  ]);
  return toCsv(header, rows);
}

export function weightsCsv(weights: readonly WeightEntry[]): string {
  const c = t.data.csv;
  const header = [c.date, c.weight, c.waist, c.bodyFat, c.note];
  const sorted = [...weights].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  return toCsv(
    header,
    sorted.map((w) => [w.date, w.weightKg, w.waistCm, w.bodyFatPct, w.note]),
  );
}
