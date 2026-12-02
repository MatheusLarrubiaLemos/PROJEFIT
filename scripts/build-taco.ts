/**
 * Gera src/data/taco.json a partir da planilha oficial da TACO 4ª edição (PLANO §6.2).
 *
 * Uso: npm run taco:build
 * - Lê data/raw/Taco-4a-Edicao.xlsx; se não existir, tenta baixar do site do NEPA/UNICAMP.
 * - Se o download falhar, salve o arquivo manualmente nessa pasta (link em TACO_SOURCE.xlsxUrl).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import ExcelJS from 'exceljs';

import {
  mergeTables,
  parseTable1,
  parseTable2,
  TACO_SOURCE,
  validateTaco,
  type Cell,
  type SheetRows,
  type TacoFood,
} from './taco/parse';

const ROOT = join(__dirname, '..');
export const RAW_XLSX = join(ROOT, 'data', 'raw', 'Taco-4a-Edicao.xlsx');
const OUT_JSON = join(ROOT, 'src', 'data', 'taco.json');
/** Suba quando a forma de normalizar mudar (força recarregar a TACO no app). */
const PARSER_VERSION = 1;

function toCell(value: ExcelJS.CellValue): Cell {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'boolean' || value instanceof Date) return String(value);
  if ('result' in value) return toCell(value.result as ExcelJS.CellValue);
  if ('richText' in value) return value.richText.map((r) => r.text).join('');
  if ('text' in value) return String(value.text);
  return undefined;
}

export async function readSheets(path: string): Promise<{ table1: SheetRows; table2: SheetRows }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const read = (name: string): SheetRows => {
    const ws = wb.getWorksheet(name);
    if (!ws) throw new Error(`Aba "${name}" não encontrada na planilha da TACO`);
    const rows: Cell[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const values = row.values as ExcelJS.CellValue[];
      rows.push(
        Array.from({ length: Math.max(values.length - 1, 0) }, (_, i) => toCell(values[i + 1])),
      );
    });
    return { rows };
  };
  return { table1: read('CMVCol taco3'), table2: read('AGtaco3') };
}

/** XLSX é um ZIP: começa com "PK\x03\x04". */
function isXlsx(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

async function ensureRawFile(): Promise<void> {
  if (existsSync(RAW_XLSX)) {
    if (!isXlsx(readFileSync(RAW_XLSX))) {
      throw new Error(
        `${RAW_XLSX} não é uma planilha XLSX válida. Apague o arquivo e rode de novo.`,
      );
    }
    return;
  }
  mkdirSync(dirname(RAW_XLSX), { recursive: true });
  console.log(`Baixando a TACO oficial de ${TACO_SOURCE.xlsxUrl} ...`);
  try {
    const res = await fetch(TACO_SOURCE.xlsxUrl, {
      headers: { 'User-Agent': 'ProjeFit-build/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    // O site pode responder 200 com uma página HTML (aviso, bloqueio): não salvar isso.
    if (!isXlsx(bytes)) throw new Error('a resposta não é uma planilha XLSX');
    writeFileSync(RAW_XLSX, bytes);
  } catch (error) {
    throw new Error(
      `Não foi possível baixar a planilha (${String(error)}). Baixe manualmente em\n` +
        `${TACO_SOURCE.xlsxUrl}\ne salve como ${RAW_XLSX}`,
    );
  }
}

/** Uma linha por alimento: diffs legíveis no git. */
function serialize(meta: object, foods: readonly TacoFood[]): string {
  const lines = foods.map((f) => `    ${JSON.stringify(f)}`);
  return `{\n  "meta": ${JSON.stringify(meta)},\n  "foods": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

export async function buildTaco(): Promise<TacoFood[]> {
  await ensureRawFile();
  const sha256 = createHash('sha256').update(readFileSync(RAW_XLSX)).digest('hex');
  const { table1, table2 } = await readSheets(RAW_XLSX);
  const foods = mergeTables(parseTable1(table1), parseTable2(table2));
  const { errors } = validateTaco(foods);
  if (errors.length > 0) throw new Error(`TACO inválida:\n- ${errors.join('\n- ')}`);
  const meta = {
    source: TACO_SOURCE,
    xlsxSha256: sha256,
    dataVersion: `${sha256.slice(0, 12)}-p${PARSER_VERSION}`,
    foodCount: foods.length,
    markers: { Tr: 0, NA: 0, '*': 'ausente', vazio: 'ausente' },
  };
  mkdirSync(dirname(OUT_JSON), { recursive: true });
  writeFileSync(OUT_JSON, serialize(meta, foods));
  return foods;
}

if (require.main === module) {
  buildTaco()
    .then((foods) => {
      const categories = new Set(foods.map((f) => f.category));
      const noEnergy = foods.filter((f) => f.per100.energy_kcal === undefined);
      console.log(`OK: ${foods.length} alimentos em ${categories.size} categorias → ${OUT_JSON}`);
      console.log(
        `Sem energia conhecida ("*" = em reavaliação na TACO): ${noEnergy.map((f) => `${f.number} ${f.name}`).join('; ')}`,
      );
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
