/**
 * Confere src/data/taco.json com o PDF oficial da TACO (PLANO §6.2, Fase 2).
 *
 * Uso: npx tsx scripts/verify-taco.ts <pdf>   (precisa do `pdftotext`, do pacote poppler-utils)
 *
 * 1. PDF × planilha: para cada alimento e cada coluna das Tabelas 1 e 2, a sequência de valores
 *    impressos no PDF deve ser igual à da planilha (formatada com as casas decimais do PDF).
 * 2. Planilha × taco.json: cada coluna importada deve ter o mesmo valor (Tr/NA → 0; "*"/vazio → ausente).
 * 3. Imprime 20 alimentos sorteados (semente fixa) lado a lado, para o registro em docs/FONTES.md.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { TACO } from '../src/data/taco';
import { RAW_XLSX, readSheets } from './build-taco';
import {
  correctedRow,
  parseCell,
  rawMarker,
  roundTaco,
  TABLE1_COLUMNS,
  TABLE2_COLUMNS,
  type Cell,
} from './taco/parse';

type PageType = 'A' | 'B' | 'C' | 'D';

/** Colunas de cada página do PDF, na ordem impressa: [coluna da planilha, casas decimais]. */
const PAGE_COLUMNS: Record<PageType, { sheet: 1 | 2; cols: [number, number][] }> = {
  A: { sheet: 1, cols: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((c) => [c, dec1(c)]) },
  B: {
    sheet: 1,
    cols: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].map((c) => [c, dec1(c)]),
  },
  C: { sheet: 2, cols: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => [c, c <= 4 ? 1 : 2]) },
  D: { sheet: 2, cols: [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((c) => [c, 2]) },
};

function dec1(col: number): number {
  const spec = TABLE1_COLUMNS.find((c) => c.col === col);
  if (!spec) throw new Error(`Coluna ${col} sem especificação`);
  return spec.decimals;
}

function pageTypeOf(header: string): PageType | null {
  if (header.includes('Umidade')) return 'A';
  if (header.includes('Manganês')) return 'B';
  if (header.includes('turados')) return 'C';
  if (header.includes('14:1')) return 'D';
  if (header.includes('Triptofano') || header.includes('Valina')) return null; // Tabela 3
  return null;
}

/** Tokens impressos no PDF por (página, alimento). */
function parsePdf(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let page: PageType | null = null;
  for (const line of text.split('\n')) {
    if (line.includes('Número do')) {
      page = pageTypeOf(line);
      continue;
    }
    if (!page) continue;
    const m = /^\s{0,8}(\d{1,3})\s{2,}(.*)$/.exec(line);
    if (!m) continue;
    const number = Number(m[1]);
    let rest = (m[2] ?? '').trim();
    if (page === 'A' || page === 'C') {
      const parts = rest.split(/\s{2,}/);
      parts.shift(); // nome do alimento
      rest = parts.join(' ');
    }
    const tokens = rest
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/^(\d+(?:,\d+)?)[ab]$/, '$1')); // chamadas de nota "10b"
    out.set(`${page}:${number}`, tokens);
  }
  return out;
}

/** Como a planilha apareceria no PDF; `alts` = formas aceitas (valor que arredonda para 0 → "Tr"). */
function expectedToken(raw: Cell, decimals: number): string[] | null {
  const marker = rawMarker(raw);
  if (marker === '') return null;
  if (typeof marker !== 'number') return [marker];
  const rounded = roundTaco(marker, decimals);
  const text = rounded.toFixed(decimals).replace('.', ',');
  return rounded === 0 && marker > 0 ? ['Tr', text] : [text];
}

async function main(): Promise<void> {
  const pdf =
    process.argv[2] ??
    join(__dirname, '..', 'data', 'raw', 'taco_4_edicao_ampliada_e_revisada.pdf');
  const text = execFileSync('pdftotext', ['-layout', pdf, '-'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const printed = parsePdf(text);
  const { table1, table2 } = await readSheets(RAW_XLSX);
  const rowsBy = (table: 1 | 2, rows: readonly (readonly Cell[])[]) =>
    new Map(
      rows
        .filter((r) => typeof r[0] === 'number')
        .map((r) => [r[0] as number, correctedRow(table, r)] as const),
    );
  const sheet1 = rowsBy(1, table1.rows);
  const sheet2 = rowsBy(2, table2.rows);
  const taco = TACO;

  const problems: string[] = [];
  let comparedValues = 0;
  let comparedPages = 0;

  // 1) PDF × planilha
  for (const [page, spec] of Object.entries(PAGE_COLUMNS) as [
    PageType,
    (typeof PAGE_COLUMNS)[PageType],
  ][]) {
    const sheet = spec.sheet === 1 ? sheet1 : sheet2;
    for (const [number, row] of sheet) {
      const tokens = printed.get(`${page}:${number}`);
      if (!tokens) {
        problems.push(`PDF sem a linha do alimento ${number} na página ${page}`);
        continue;
      }
      const expected = spec.cols
        .map(([c, d]) => expectedToken(row[c], d))
        .filter((e): e is string[] => e !== null);
      comparedPages++;
      const same =
        expected.length === tokens.length &&
        expected.every((alts, i) => alts.includes(tokens[i] ?? ''));
      if (!same) {
        problems.push(
          `Alimento ${number}, página ${page}: PDF [${tokens.join(' ')}] × planilha [${expected.map((a) => a[0]).join(' ')}]`,
        );
      } else comparedValues += tokens.length;
    }
  }

  // 2) planilha × taco.json
  let jsonChecks = 0;
  for (const food of taco.foods) {
    const r1 = sheet1.get(food.number);
    const r2 = sheet2.get(food.number);
    const check = (cols: typeof TABLE1_COLUMNS, row: readonly Cell[] | undefined) => {
      for (const { col, code, decimals } of cols) {
        if (!code) continue;
        const v = row ? parseCell(row[col]) : undefined;
        const want = v === undefined ? undefined : roundTaco(v, decimals);
        const got = food.per100[code];
        jsonChecks++;
        if (want !== got)
          problems.push(`taco.json, alimento ${food.number}, ${code}: ${got} × planilha ${want}`);
      }
    };
    check(TABLE1_COLUMNS, r1);
    check(TABLE2_COLUMNS, r2);
  }

  // 3) 20 alimentos sorteados (semente fixa) para o registro
  let seed = 20261202;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const sample = new Set<number>();
  while (sample.size < 20) sample.add(1 + Math.floor(rand() * 597));
  const fmt = (v: number | undefined) => (v === undefined ? '—' : String(v).replace('.', ','));
  console.log(
    '| Nº | Alimento | kcal | Prot. (g) | Lip. (g) | Carb. (g) | Fibra (g) | Ca (mg) | Fe (mg) | Na (mg) | Vit. C (mg) | PDF = app |',
  );
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const n of [...sample].sort((a, b) => a - b)) {
    const f = taco.foods.find((x) => x.number === n) as (typeof taco.foods)[number];
    const ok = !problems.some((p) => p.includes(`alimento ${n},`) || p.includes(`Alimento ${n},`));
    const p = f.per100;
    console.log(
      `| ${n} | ${f.name} | ${fmt(p.energy_kcal)} | ${fmt(p.protein_g)} | ${fmt(p.fat_g)} | ${fmt(p.carbs_g)} | ${fmt(p.fiber_g)} | ${fmt(p.calcium_mg)} | ${fmt(p.iron_mg)} | ${fmt(p.sodium_mg)} | ${fmt(p.vit_c_mg)} | ${ok ? 'sim' : 'NÃO'} |`,
    );
  }

  console.log(
    `\nPáginas×alimentos conferidos no PDF: ${comparedPages}; valores iguais: ${comparedValues}`,
  );
  console.log(`Valores conferidos planilha × taco.json: ${jsonChecks}`);
  if (problems.length > 0) {
    console.log(`\n${problems.length} divergência(s):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('SEM DIVERGÊNCIAS');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
