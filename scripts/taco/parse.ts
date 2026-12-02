/**
 * Leitura e normalização da TACO 4ª edição (NEPA/UNICAMP, 2011) — PLANO §6.2.
 *
 * Legenda oficial (rodapé da Tabela 1 do PDF):
 * - "Tr" (traço: arredonda para 0 na precisão da tabela ou abaixo do limite de quantificação) → 0
 * - "NA" (não aplicável) → 0
 * - "*" (análises em reavaliação) e célula em branco (análise não solicitada) → ausente
 *
 * Os valores da planilha são médias sem arredondar; arredondamos para as casas decimais do PDF
 * oficial, para o app mostrar exatamente os números publicados.
 */
import type { NutrientCode, NutrientMap } from '../../src/core/nutrients';
import { roundTo } from '../../src/core/units';

export const TACO_SOURCE = {
  title: 'Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada',
  publisher: 'NEPA/UNICAMP',
  year: 2011,
  xlsxUrl: 'https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/Taco-4a-Edicao.xlsx',
  pdfUrl:
    'https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf',
  license: 'Reprodução permitida desde que citada a fonte.',
} as const;

/** Total de alimentos da Tabela 1 da 4ª edição. */
export const TACO_FOOD_COUNT = 597;

/**
 * Arredonda para as casas do PDF. A planilha tem ruído de ponto flutuante (ex.: 0,6499999999999999
 * onde a média é 0,65, que o PDF publica como 0,7); a tolerância de 1e-9 absorve esse ruído.
 */
export function roundTaco(value: number, decimals: number): number {
  return roundTo(value + 1e-9, decimals);
}

/**
 * Onde a planilha e o PDF oficiais divergem, vale o PDF (a publicação). Encontrado pela conferência
 * completa de scripts/verify-taco.ts em 02/12/2026 (ver docs/FONTES.md).
 */
export const PDF_CORRECTIONS: Record<
  number,
  { table: 1 | 2; col: number; value: Cell; note: string }[]
> = {
  17: [
    {
      table: 1,
      col: 22,
      value: null,
      note: 'Bolo, pronto, coco: RE em branco no PDF (planilha: Tr)',
    },
    {
      table: 1,
      col: 23,
      value: null,
      note: 'Bolo, pronto, coco: RAE em branco no PDF (planilha: Tr)',
    },
  ],
  58: [
    {
      table: 1,
      col: 22,
      value: 18,
      note: 'Pastel, de queijo, frito: RE 18 no PDF (planilha: em branco)',
    },
    {
      table: 1,
      col: 23,
      value: 18,
      note: 'Pastel, de queijo, frito: RAE 18 no PDF (planilha: em branco)',
    },
  ],
  145: [
    { table: 1, col: 22, value: 96, note: 'Pimentão, vermelho, cru: RE 96 no PDF (planilha: 86)' },
    { table: 1, col: 23, value: 48, note: 'Pimentão, vermelho, cru: RAE 48 no PDF (planilha: 43)' },
  ],
};

/** Linha com as correções do PDF aplicadas. */
export function correctedRow(table: 1 | 2, row: readonly Cell[]): readonly Cell[] {
  const fixes = PDF_CORRECTIONS[row[0] as number]?.filter((f) => f.table === table);
  if (!fixes || fixes.length === 0) return row;
  const copy = [...row];
  for (const fix of fixes) copy[fix.col] = fix.value;
  return copy;
}

export type Cell = number | string | null | undefined;

/**
 * Erros de digitação conhecidos da planilha oficial, corrigidos pelo valor do PDF.
 * Qualquer outro texto fora da legenda faz o build falhar (melhor que adivinhar).
 */
const KNOWN_TYPOS: Record<string, string> = {
  ',0,02': '0,02', // alimento 373 (Carne, bovina, paleta, com gordura, crua), piridoxina
};

/** Valor de uma célula segundo a legenda: número, 0 (Tr/NA) ou `undefined` (ausente). */
export function parseCell(raw: Cell): number | undefined {
  if (raw === null || raw === undefined) return undefined;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) throw new Error(`Número inválido na TACO: ${raw}`);
    return raw;
  }
  const s = raw.trim();
  if (s === '' || s === '*' || s === '-') return undefined;
  if (s === 'Tr' || s === 'NA') return 0;
  const normalized = (KNOWN_TYPOS[s] ?? s).replace(',', '.');
  const value = Number(normalized);
  if (!/^\d+(\.\d+)?$/.test(normalized) || !Number.isFinite(value)) {
    throw new Error(`Marcador desconhecido na TACO: "${raw}"`);
  }
  return value;
}

/** Marcador bruto (para conferência com o PDF): 'Tr', 'NA', '*', vazio ou número. */
export function rawMarker(raw: Cell): 'Tr' | 'NA' | '*' | '' | number {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') return raw;
  const s = raw.trim();
  if (s === 'Tr' || s === 'NA' || s === '*') return s;
  if (s === '' || s === '-') return '';
  const v = parseCell(s);
  return v === undefined ? '' : v;
}

export interface ColumnSpec {
  /** Índice da coluna (0 = número do alimento). */
  col: number;
  /** Código do catálogo (§6.1); `null` = coluna só conferida com o PDF, não importada. */
  code: NutrientCode | null;
  /** Casas decimais do PDF oficial. */
  decimals: number;
  label: string;
}

/** Tabela 1 — aba "CMVCol taco3": centesimal, minerais, vitaminas e colesterol. */
export const TABLE1_COLUMNS: readonly ColumnSpec[] = [
  { col: 2, code: 'water_g', decimals: 1, label: 'Umidade (%)' },
  { col: 3, code: 'energy_kcal', decimals: 0, label: 'Energia (kcal)' },
  { col: 4, code: null, decimals: 0, label: 'Energia (kJ)' },
  { col: 5, code: 'protein_g', decimals: 1, label: 'Proteína (g)' },
  { col: 6, code: 'fat_g', decimals: 1, label: 'Lipídeos (g)' },
  { col: 7, code: 'cholesterol_mg', decimals: 0, label: 'Colesterol (mg)' },
  // Carboidrato total por diferença: inclui a fibra.
  { col: 8, code: 'carbs_g', decimals: 1, label: 'Carboidrato (g)' },
  { col: 9, code: 'fiber_g', decimals: 1, label: 'Fibra alimentar (g)' },
  { col: 10, code: null, decimals: 1, label: 'Cinzas (g)' },
  { col: 11, code: 'calcium_mg', decimals: 0, label: 'Cálcio (mg)' },
  { col: 12, code: 'magnesium_mg', decimals: 0, label: 'Magnésio (mg)' },
  { col: 14, code: 'manganese_mg', decimals: 2, label: 'Manganês (mg)' },
  { col: 15, code: 'phosphorus_mg', decimals: 0, label: 'Fósforo (mg)' },
  { col: 16, code: 'iron_mg', decimals: 1, label: 'Ferro (mg)' },
  { col: 17, code: 'sodium_mg', decimals: 0, label: 'Sódio (mg)' },
  { col: 18, code: 'potassium_mg', decimals: 0, label: 'Potássio (mg)' },
  { col: 19, code: 'copper_mg', decimals: 2, label: 'Cobre (mg)' },
  { col: 20, code: 'zinc_mg', decimals: 1, label: 'Zinco (mg)' },
  { col: 21, code: 'retinol_ug', decimals: 0, label: 'Retinol (µg)' },
  { col: 22, code: null, decimals: 0, label: 'RE (µg)' },
  { col: 23, code: 'vit_a_rae_ug', decimals: 0, label: 'RAE (µg)' },
  { col: 24, code: 'thiamin_mg', decimals: 2, label: 'Tiamina (mg)' },
  { col: 25, code: 'riboflavin_mg', decimals: 2, label: 'Riboflavina (mg)' },
  // Piridoxina = vitamina B6.
  { col: 26, code: 'vit_b6_mg', decimals: 2, label: 'Piridoxina (mg)' },
  // Niacina pré-formada (a DRI usa equivalentes de niacina, NE: ver docs/FONTES.md).
  { col: 27, code: 'niacin_mg', decimals: 2, label: 'Niacina (mg)' },
  { col: 28, code: 'vit_c_mg', decimals: 1, label: 'Vitamina C (mg)' },
];

/** Tabela 2 — aba "AGtaco3": ácidos graxos (g por 100 g). */
export const TABLE2_COLUMNS: readonly ColumnSpec[] = [
  { col: 2, code: 'sat_fat_g', decimals: 1, label: 'Saturados (g)' },
  { col: 3, code: 'mono_fat_g', decimals: 1, label: 'Monoinsaturados (g)' },
  { col: 4, code: 'poly_fat_g', decimals: 1, label: 'Poli-insaturados (g)' },
];
/** Isômeros trans da Tabela 2: 18:1t e 18:2t (2 casas no PDF). */
export const TABLE2_TRANS_COLUMNS = [23, 24] as const;

/** Teores alcoólicos do rodapé da Tabela 1 (g/100 g), com o nome sem a chamada da nota. */
export const ALCOHOL_FOOTNOTES: Record<number, { name: string; alcohol_g: number }> = {
  472: { name: 'Cana, aguardente', alcohol_g: 31.1 },
  474: { name: 'Cerveja, pilsen', alcohol_g: 3.6 },
};

export interface TacoFood {
  /** Número do alimento na TACO (1–597). */
  number: number;
  name: string;
  category: string;
  per100: NutrientMap;
}

/** Espaços duplicados ou nas pontas (há alguns na planilha oficial). */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

/** Linhas de cabeçalho repetidas ao longo da planilha. */
const HEADER_MARKERS = new Set(['Número do', 'Alimento']);

export interface SheetRows {
  /** Linhas da planilha, cada uma como array 0-based de células. */
  rows: readonly (readonly Cell[])[];
}

function isFoodRow(row: readonly Cell[]): boolean {
  return typeof row[0] === 'number' && Number.isInteger(row[0]);
}

/** Lê a Tabela 1: alimentos com categoria e nutrientes da Tabela 1. */
export function parseTable1(sheet: SheetRows): TacoFood[] {
  const foods: TacoFood[] = [];
  let category: string | null = null;
  for (let row of sheet.rows) {
    const first = row[0];
    if (typeof first === 'string') {
      const label = cleanName(first);
      if (label === 'Legenda') break;
      // Linha de categoria: só o rótulo (células mescladas repetem o valor na coluna seguinte).
      const second = row[1];
      const isLabelOnly =
        second === null || second === undefined || cleanName(String(second)) === label;
      if (!HEADER_MARKERS.has(label) && isLabelOnly) category = label;
      continue;
    }
    if (!isFoodRow(row)) continue;
    const number = row[0] as number;
    if (category === null) throw new Error(`Alimento ${number} sem categoria`);
    row = correctedRow(1, row);
    let name = cleanName(String(row[1] ?? ''));
    const per100: NutrientMap = {};
    for (const { col, code, decimals } of TABLE1_COLUMNS) {
      if (!code) continue;
      const value = parseCell(row[col]);
      if (value !== undefined) per100[code] = roundTaco(value, decimals);
    }
    const footnote = ALCOHOL_FOOTNOTES[number];
    if (footnote) {
      if (!name.startsWith(footnote.name)) {
        throw new Error(`Rodapé de álcool não confere com o alimento ${number}: ${name}`);
      }
      name = footnote.name;
      per100.alcohol_g = footnote.alcohol_g;
    }
    foods.push({ number, name, category, per100 });
  }
  return foods;
}

/** Lê a Tabela 2 (ácidos graxos) por número do alimento. */
export function parseTable2(sheet: SheetRows): Map<number, NutrientMap> {
  const out = new Map<number, NutrientMap>();
  for (let row of sheet.rows) {
    if (!isFoodRow(row)) continue;
    const number = row[0] as number;
    row = correctedRow(2, row);
    const fats: NutrientMap = {};
    for (const { col, code, decimals } of TABLE2_COLUMNS) {
      if (!code) continue;
      const value = parseCell(row[col]);
      if (value !== undefined) fats[code] = roundTaco(value, decimals);
    }
    // Trans = 18:1t + 18:2t. Se só um isômero aparece, o outro não foi detectado no perfil;
    // se nenhum aparece, o valor fica desconhecido (ver docs/DECISOES.md).
    const trans = TABLE2_TRANS_COLUMNS.map((c) => parseCell(row[c])).filter(
      (v): v is number => v !== undefined,
    );
    if (trans.length > 0) {
      fats.trans_fat_g = roundTaco(
        trans.reduce((a, b) => a + roundTaco(b, 2), 0),
        2,
      );
    }
    out.set(number, fats);
  }
  return out;
}

/** Junta as tabelas 1 e 2. */
export function mergeTables(foods: TacoFood[], fats: Map<number, NutrientMap>): TacoFood[] {
  return foods.map((food) => ({ ...food, per100: { ...food.per100, ...fats.get(food.number) } }));
}

export interface TacoValidation {
  errors: string[];
}

/** Validações do PLANO §6.2: quantidade de itens igual à oficial e valores plausíveis. */
export function validateTaco(foods: readonly TacoFood[]): TacoValidation {
  const errors: string[] = [];
  if (foods.length !== TACO_FOOD_COUNT) {
    errors.push(`Esperados ${TACO_FOOD_COUNT} alimentos, encontrados ${foods.length}`);
  }
  const numbers = new Set(foods.map((f) => f.number));
  if (numbers.size !== foods.length) errors.push('Números de alimento repetidos');
  for (let n = 1; n <= TACO_FOOD_COUNT; n++) {
    if (!numbers.has(n)) errors.push(`Alimento ${n} ausente`);
  }
  for (const f of foods) {
    if (!f.name) errors.push(`Alimento ${f.number} sem nome`);
    const kcal = f.per100.energy_kcal;
    if (kcal !== undefined && (kcal < 0 || kcal > 900)) {
      errors.push(`Alimento ${f.number}: energia fora de 0–900 kcal (${kcal})`);
    }
    for (const [code, value] of Object.entries(f.per100)) {
      if (value < 0) errors.push(`Alimento ${f.number}: ${code} negativo`);
      if (code.endsWith('_g') && code !== 'water_g' && value > 100) {
        errors.push(`Alimento ${f.number}: ${code} acima de 100 g/100 g`);
      }
    }
  }
  return { errors };
}
