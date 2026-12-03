/**
 * `eval:scan` (PLANO §7.11): gabarito anotado pelo usuário, comparação com o scanner e resumo por
 * modelo. Sem rede nem disco (testável); scripts/eval-scan.ts liga as partes reais.
 */
import { scaleNutrients } from '@/core/portion';
import { normalizeText, sharesFoodWord, tokenize } from '@/core/search';
import { parseDecimal } from '@/i18n/format';
import type { ScannedItem } from '@/server/contract';

/** Um item do gabarito: o que a pessoa comeu, quanto (g ou mL) e as kcal dessa quantidade. */
export interface ExpectedItem {
  photo: string;
  name: string;
  amount: number;
  kcal: number;
  line: number;
}

export interface ExpectedPhoto {
  photo: string;
  items: ExpectedItem[];
  kcal: number;
}

/**
 * kcal por 100 g de um alimento da TACO, pelo número ou pelo nome exato (como aparece na busca do
 * app); `undefined` se não existe ou não tem kcal.
 */
export type TacoKcal = (ref: string) => number | undefined;

export const CSV_HEADER = 'foto;alimento;gramas;taco;kcal';

export class ExpectedCsvError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`eval/expected.csv com problemas:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ExpectedCsvError';
  }
}

/** Divide uma linha de CSV; aspas protegem o separador ("Arroz, feijão") e "" vira ". */
export function splitCsvLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === separator) {
      cells.push(cell.trim());
      cell = '';
    } else cell += c;
  }
  cells.push(cell.trim());
  return cells;
}

/** Nome de arquivo comparável (o Windows não diferencia maiúsculas). */
export const photoKey = (name: string) => name.trim().toLowerCase();

/** Busca na TACO pelo número ou pelo nome (sem diferença de acento, maiúscula ou pontuação). */
export function tacoLookup(
  foods: readonly { number: number; name: string; per100: { energy_kcal?: number } }[],
): TacoKcal {
  const byNumber = new Map(foods.map((f) => [String(f.number), f.per100.energy_kcal]));
  const byName = new Map(foods.map((f) => [normalizeText(f.name), f.per100.energy_kcal]));
  return (ref) => byNumber.get(ref.trim()) ?? byName.get(normalizeText(ref));
}

/**
 * Lê o gabarito: uma linha por item, `foto;alimento;gramas;taco;kcal` (separador `;` ou `,`,
 * decidido pelo cabeçalho; linhas vazias ou com `#` são ignoradas). As kcal do item vêm de `kcal`
 * (ex.: de um rótulo) ou, se vazio, da TACO (número ou nome em `taco`) × gramas / 100.
 */
export function parseExpectedCsv(text: string, tacoKcal: TacoKcal): ExpectedPhoto[] {
  const problems: string[] = [];
  const items: ExpectedItem[] = [];
  let header: string[] | undefined;
  let separator = ';';

  text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const line = raw.trim();
      const lineNo = index + 1;
      if (!line || line.startsWith('#')) return;
      if (!header) {
        separator = line.includes(';') ? ';' : ',';
        header = splitCsvLine(line, separator).map(normalizeText);
        for (const column of ['foto', 'alimento', 'gramas']) {
          if (!header.includes(column))
            problems.push(`linha ${lineNo}: falta a coluna "${column}"`);
        }
        return;
      }
      const cells = splitCsvLine(line, separator);
      const columns = header;
      const get = (column: string) => {
        const i = columns.indexOf(column);
        return i >= 0 ? (cells[i] ?? '') : '';
      };
      const photo = get('foto');
      const name = get('alimento');
      const amount = parseDecimal(get('gramas'));
      const kcalText = get('kcal');
      const tacoText = get('taco');
      const where = `linha ${lineNo}`;

      if (!photo) problems.push(`${where}: falta o nome da foto`);
      if (!name) problems.push(`${where}: falta o alimento`);
      if (amount === null || amount <= 0) {
        problems.push(`${where}: gramas inválidas ("${get('gramas')}")`);
        return;
      }
      let kcal: number | undefined;
      if (kcalText) {
        const value = parseDecimal(kcalText);
        if (value === null) problems.push(`${where}: kcal inválidas ("${kcalText}")`);
        else kcal = value;
      } else if (tacoText) {
        const per100 = tacoKcal(tacoText);
        if (per100 === undefined) {
          problems.push(`${where}: "${tacoText}" não está na TACO (use o número ou o nome exato)`);
        } else kcal = scaleNutrients({ energy_kcal: per100 }, amount).energy_kcal;
      } else {
        problems.push(`${where}: preencha "taco" (número ou nome na TACO) ou "kcal"`);
      }
      if (photo && name && kcal !== undefined) {
        items.push({ photo, name, amount, kcal, line: lineNo });
      }
    });

  if (!header) problems.push(`arquivo vazio: a primeira linha deve ser "${CSV_HEADER}"`);
  if (problems.length > 0) throw new ExpectedCsvError(problems);

  const photos = new Map<string, ExpectedPhoto>();
  for (const item of items) {
    const key = photoKey(item.photo);
    const entry = photos.get(key) ?? { photo: item.photo, items: [], kcal: 0 };
    entry.items.push(item);
    entry.kcal += item.kcal;
    photos.set(key, entry);
  }
  return [...photos.values()];
}

export interface RunUsage {
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
}

export type PhotoRun =
  | {
      ok: true;
      photo: string;
      /** Modelo pedido; `servedModel` é o que respondeu (difere se houve fallback). */
      model: string;
      servedModel: string;
      latencyMs: number;
      imageBytes: number;
      usage: RunUsage;
      isFood: boolean;
      notes: string[];
      items: ScannedItem[];
    }
  | { ok: false; photo: string; model: string; latencyMs: number; error: string };

export type SuccessfulRun = Extract<PhotoRun, { ok: true }>;

export interface PhotoScore {
  kcal: number;
  expectedKcal: number;
  /** (previsto − gabarito) / gabarito, em %; `null` se o gabarito tem 0 kcal. */
  errorPct: number | null;
  items: number;
  expectedItems: number;
  /** Itens do gabarito com um item do scanner que tem palavra de alimento em comum. */
  recognized: number;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
export const itemKcal = (item: ScannedItem) => item.nutrients.energy_kcal ?? 0;

export function scorePhoto(run: SuccessfulRun, expected: ExpectedPhoto): PhotoScore {
  const kcal = sum(run.items.map(itemKcal));
  const used = new Set<number>();
  let recognized = 0;
  for (const item of expected.items) {
    const query = tokenize(item.name);
    const index = run.items.findIndex(
      (p, i) =>
        !used.has(i) &&
        (sharesFoodWord(query, tokenize(p.namePt)) ||
          sharesFoodWord(query, tokenize(p.match.name))),
    );
    if (index >= 0) {
      used.add(index);
      recognized += 1;
    }
  }
  return {
    kcal,
    expectedKcal: expected.kcal,
    errorPct: expected.kcal > 0 ? ((kcal - expected.kcal) / expected.kcal) * 100 : null,
    items: run.items.length,
    expectedItems: expected.items.length,
    recognized,
  };
}

/** Percentil pelo posto mais próximo (p em 0–1); `null` sem valores. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil(p * sorted.length)));
  return sorted[rank - 1] ?? null;
}

const mean = (values: readonly number[]) =>
  values.length > 0 ? sum(values) / values.length : null;

export interface ModelSummary {
  model: string;
  runs: number;
  ok: number;
  /** Falhas por tipo (timeout, refusal, busy…). */
  failures: Record<string, number>;
  /** Execuções com gabarito (entram no erro de kcal e nos itens reconhecidos). */
  scored: number;
  kcalMape: number | null;
  kcalBias: number | null;
  recognized: number;
  expectedItems: number;
  /** Latência de todas as execuções, inclusive as que falharam (é o que a pessoa espera). */
  medianLatencyMs: number | null;
  p90LatencyMs: number | null;
  under10s: number | null;
  meanCostUsd: number | null;
  totalCostUsd: number;
  /** Modelos que de fato responderam (mostra quando houve fallback). */
  servedModels: string[];
}

export function summarize(
  model: string,
  runs: readonly PhotoRun[],
  expected: ReadonlyMap<string, ExpectedPhoto>,
): ModelSummary {
  const mine = runs.filter((r) => r.model === model);
  const ok = mine.filter((r): r is SuccessfulRun => r.ok);
  const failures: Record<string, number> = {};
  for (const run of mine) {
    if (!run.ok) failures[run.error] = (failures[run.error] ?? 0) + 1;
  }
  const scores = ok.flatMap((run) => {
    const reference = expected.get(photoKey(run.photo));
    return reference ? [scorePhoto(run, reference)] : [];
  });
  const errors = scores.flatMap((s) => (s.errorPct === null ? [] : [s.errorPct]));
  const latencies = mine.map((r) => r.latencyMs);
  const costs = ok.flatMap((r) => (r.usage.costUsd === null ? [] : [r.usage.costUsd]));
  return {
    model,
    runs: mine.length,
    ok: ok.length,
    failures,
    scored: scores.length,
    kcalMape: mean(errors.map(Math.abs)),
    kcalBias: mean(errors),
    recognized: sum(scores.map((s) => s.recognized)),
    expectedItems: sum(scores.map((s) => s.expectedItems)),
    medianLatencyMs: percentile(latencies, 0.5),
    p90LatencyMs: percentile(latencies, 0.9),
    under10s:
      latencies.length > 0 ? latencies.filter((ms) => ms < 10_000).length / latencies.length : null,
    meanCostUsd: mean(costs),
    totalCostUsd: sum(costs),
    servedModels: [...new Set(ok.map((r) => r.servedModel))],
  };
}

// ---------------------------------------------------------------------------------------------
// Relatório (pt-BR)

const fmt = (value: number, digits: number) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (pct: number) => `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${fmt(Math.abs(pct), 1)}%`;
const seconds = (ms: number | null) => (ms === null ? '—' : `${fmt(ms / 1000, 1)} s`);
const usd = (value: number | null, digits = 4) =>
  value === null ? '—' : `US$ ${fmt(value, digits)}`;
const kcalText = (kcal: number) => `${fmt(kcal, 0)} kcal`;
const unitOf = (item: ScannedItem) => (item.unit === 'ml' ? 'mL' : 'g');
const SOURCE_LABEL: Record<ScannedItem['match']['source'], string> = {
  taco: 'TACO',
  usda: 'USDA',
  ai: 'IA',
};

/** Bloco de uma foto no terminal: itens, gramas, kcal, latência e custo (§7.11). */
export function formatRun(run: PhotoRun, expected: ExpectedPhoto | undefined): string {
  if (!run.ok) {
    return `${run.photo} · ${run.model} · ${seconds(run.latencyMs)} · FALHOU (${run.error})`;
  }
  const served = run.servedModel === run.model ? '' : ` (respondeu ${run.servedModel})`;
  const lines = [
    `${run.photo} · ${run.model}${served} · ${seconds(run.latencyMs)} · ${usd(run.usage.costUsd)} ` +
      `(${fmt(run.usage.inputTokens, 0)} + ${fmt(run.usage.outputTokens, 0)} tokens) · ` +
      `${fmt(run.imageBytes / 1024, 0)} KB`,
  ];
  if (!run.isFood) lines.push('  (sem comida na foto)');
  for (const item of run.items) {
    lines.push(
      `  • ${item.namePt} — ${fmt(item.amount, 0)} ${unitOf(item)} — ` +
        `${SOURCE_LABEL[item.match.source]}: ${item.match.name} — ${kcalText(itemKcal(item))} ` +
        `(${item.confidence})`,
    );
  }
  const total = sum(run.items.map(itemKcal));
  if (expected) {
    const score = scorePhoto(run, expected);
    const error = score.errorPct === null ? '' : ` (${signed(score.errorPct)})`;
    lines.push(
      `  Total ${kcalText(total)} · gabarito ${kcalText(expected.kcal)}${error} · ` +
        `itens ${score.items} (gabarito ${score.expectedItems}, reconhecidos ` +
        `${score.recognized}/${score.expectedItems})`,
    );
  } else {
    lines.push(`  Total ${kcalText(total)} · sem gabarito para esta foto`);
  }
  for (const note of run.notes) lines.push(`  Obs.: ${note}`);
  return lines.join('\n');
}

/** Resumo em Markdown (para colar em docs/PROGRESSO.md): por modelo e foto a foto. */
export function reportMarkdown(options: {
  date: string;
  promptVersion: string;
  photos: readonly string[];
  summaries: readonly ModelSummary[];
  runs: readonly PhotoRun[];
  expected: ReadonlyMap<string, ExpectedPhoto>;
}): string {
  const { summaries, runs, expected } = options;
  const out = [
    `### eval:scan — ${options.date} · prompt ${options.promptVersion} · ${options.photos.length} foto(s)`,
    '',
    '| Modelo | Respostas | Erro médio de kcal | Viés | Itens reconhecidos | Latência mediana | p90 | < 10 s | Custo médio | Custo total |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const s of summaries) {
    out.push(
      `| ${s.model} | ${s.ok}/${s.runs} | ${s.kcalMape === null ? '—' : `${fmt(s.kcalMape, 1)}%`} | ` +
        `${s.kcalBias === null ? '—' : signed(s.kcalBias)} | ` +
        `${s.expectedItems > 0 ? `${s.recognized}/${s.expectedItems}` : '—'} | ` +
        `${seconds(s.medianLatencyMs)} | ${seconds(s.p90LatencyMs)} | ` +
        `${s.under10s === null ? '—' : `${fmt(s.under10s * 100, 0)}%`} | ` +
        `${usd(s.meanCostUsd)} | ${s.ok > 0 ? usd(s.totalCostUsd) : '—'} |`,
    );
  }
  const notes = summaries.flatMap((s) => {
    const failed = Object.entries(s.failures).map(([kind, n]) => `${kind} × ${n}`);
    const fallback = s.servedModels.filter((m) => m !== s.model);
    return [
      ...(failed.length > 0 ? [`- ${s.model}: falhas ${failed.join(', ')}.`] : []),
      ...(fallback.length > 0
        ? [`- ${s.model}: respondido por ${fallback.join(', ')} em parte.`]
        : []),
    ];
  });
  if (notes.length > 0) out.push('', ...notes);

  out.push('', `| Foto | Gabarito | ${summaries.map((s) => s.model).join(' | ')} |`);
  out.push(`|---|---|${summaries.map(() => '---').join('|')}|`);
  for (const photo of options.photos) {
    const reference = expected.get(photoKey(photo));
    const cells = summaries.map((s) => {
      const run = runs.find((r) => r.model === s.model && photoKey(r.photo) === photoKey(photo));
      if (!run) return '—';
      if (!run.ok) return `falhou (${run.error})`;
      const total = sum(run.items.map(itemKcal));
      if (!reference) return kcalText(total);
      const { errorPct } = scorePhoto(run, reference);
      return errorPct === null ? kcalText(total) : `${kcalText(total)} (${signed(errorPct)})`;
    });
    out.push(`| ${photo} | ${reference ? kcalText(reference.kcal) : '—'} | ${cells.join(' | ')} |`);
  }
  out.push(
    '',
    'Erro médio = média de |previsto − gabarito| / gabarito por foto; viés = a mesma média com ' +
      'sinal (+ superestima). Latência do envio da foto já reduzida até os itens casados, como no ' +
      'servidor (inclui as falhas).',
  );
  return out.join('\n');
}

/** "sonnet" / "haiku" ou o ID completo → IDs da lista permitida, na ordem pedida. */
export function parseModels<M extends string>(
  value: string | undefined,
  allowed: readonly M[],
): M[] {
  if (!value) return [...allowed];
  const out: M[] = [];
  for (const part of value
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)) {
    const model = allowed.find((m) => m === part || m.includes(`-${part}-`));
    if (!model) throw new Error(`Modelo desconhecido: "${part}". Use: ${allowed.join(', ')}.`);
    if (!out.includes(model)) out.push(model);
  }
  return out;
}
