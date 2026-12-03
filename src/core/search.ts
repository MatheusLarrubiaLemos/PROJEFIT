/**
 * Busca local de alimentos (PLANO §6.6), pura e em memória.
 *
 * Normalização: minúsculas, sem acentos, sem pontuação, sem as stopwords "de/com/e/a/o/em/do/da".
 * Pontuação = 0,7 × (fração dos termos da busca presentes no nome)
 *           + 0,3 × (fração dos termos do nome presentes na busca)
 *           + 0,1 se o preparo bater ("cozido", "frito"…) − 0,2 se conflitar ("cru" × "cozido").
 * Empate: favoritos, depois recentes.
 *
 * Ajustes de usabilidade (docs/DECISOES.md): um termo da busca com 3+ letras também casa com o
 * começo de uma palavra ("feij" → "feijão"); plural simples e gênero dos preparos são unificados.
 */

export const SEARCH_STOPWORDS: ReadonlySet<string> = new Set([
  'de',
  'com',
  'e',
  'a',
  'o',
  'em',
  'do',
  'da',
]);

/** Preparos do PLANO §7.4 (os casos 'outro'/'desconhecido' não entram na busca). */
export type Preparation =
  'cru' | 'cozido' | 'frito' | 'assado' | 'grelhado' | 'refogado' | 'empanado' | 'ensopado';

const PREPARATION_FORMS: Record<string, Preparation> = {};
for (const [canonical, forms] of Object.entries({
  cru: ['cru', 'crua', 'crus', 'cruas'],
  cozido: ['cozido', 'cozida', 'cozidos', 'cozidas'],
  frito: ['frito', 'frita', 'fritos', 'fritas'],
  assado: ['assado', 'assada', 'assados', 'assadas'],
  grelhado: ['grelhado', 'grelhada', 'grelhados', 'grelhadas'],
  refogado: ['refogado', 'refogada', 'refogados', 'refogadas'],
  empanado: ['empanado', 'empanada', 'empanados', 'empanadas'],
  ensopado: ['ensopado', 'ensopada', 'ensopados', 'ensopadas'],
} satisfies Record<Preparation, string[]>)) {
  for (const form of forms) PREPARATION_FORMS[form] = canonical as Preparation;
}

/** Minúsculas, sem acentos e sem pontuação (só letras, números e espaços simples). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Plurais comuns do português (já sem acentos), do mais específico ao mais geral:
 * pães/limões → pao/limao; cereais → cereal; pastéis → pastel; açúcares → acucar; nozes → noz;
 * pudins → pudim; franceses → frances; ovos → ovo.
 */
const PLURAL_RULES: readonly [string, string][] = [
  ['oes', 'ao'],
  ['aes', 'ao'],
  ['ais', 'al'],
  ['eis', 'el'],
  ['ois', 'ol'],
  ['res', 'r'],
  ['zes', 'z'],
  ['ns', 'm'],
  ['eses', 'es'],
  ['s', ''],
];

function singularOnce(token: string): string {
  for (const [suffix, replacement] of PLURAL_RULES) {
    if (token.endsWith(suffix)) return token.slice(0, -suffix.length) + replacement;
  }
  return token;
}

/**
 * Aplica as regras até estabilizar, para singulares terminados em "s" e seus plurais convergirem
 * ("francês" → frances → france; "franceses" → frances → france). Busca e nomes passam pela mesma
 * função, então o radical é sempre o mesmo dos dois lados.
 */
function singular(token: string): string {
  let current = token;
  while (current.length > 3) {
    const next = singularOnce(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

/** Forma comparável de uma palavra: preparo canônico ou singular ("ovos" → "ovo"). */
function canonicalToken(token: string): string {
  return PREPARATION_FORMS[token] ?? singular(token);
}

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .filter((t) => t.length > 0 && !SEARCH_STOPWORDS.has(t))
    .map(canonicalToken);
}

export function preparationsOf(tokens: readonly string[]): Set<Preparation> {
  const out = new Set<Preparation>();
  for (const t of tokens) {
    const prep = PREPARATION_FORMS[t];
    if (prep) out.add(prep);
  }
  return out;
}

/** O termo da busca `q` casa com a palavra `t` (igual, ou começo de palavra para 3+ letras). */
function matches(q: string, t: string): boolean {
  return t === q || (q.length >= 3 && t.startsWith(q));
}

/**
 * Há pelo menos uma palavra do ALIMENTO (não de preparo) em comum entre busca e nome. Pela
 * fórmula da §6.6, só o preparo em comum já dá 0,6 numa busca de duas palavras ("quinoa cozida"
 * × "Cará, cozido"); o casamento automático (§7.6) exige isto além da pontuação.
 */
export function sharesFoodWord(query: readonly string[], name: readonly string[]): boolean {
  const food = (tokens: readonly string[]) => tokens.filter((t) => !PREPARATION_FORMS[t]);
  const nameFood = food(name);
  return food(query).some((q) => nameFood.some((t) => matches(q, t)));
}

export const PREPARATION_BONUS = 0.1;
export const PREPARATION_PENALTY = 0.2;

/** Pontuação da §6.6 entre os termos da busca e os do nome. */
export function scoreTokens(query: readonly string[], name: readonly string[]): number {
  if (query.length === 0 || name.length === 0) return 0;
  const queryHits = query.filter((q) => name.some((t) => matches(q, t))).length;
  if (queryHits === 0) return 0;
  const nameHits = name.filter((t) => query.some((q) => matches(q, t))).length;
  let score = 0.7 * (queryHits / query.length) + 0.3 * (nameHits / name.length);
  const qPrep = preparationsOf(query);
  const nPrep = preparationsOf(name);
  if (qPrep.size > 0 && nPrep.size > 0) {
    const shared = [...qPrep].some((p) => nPrep.has(p));
    score += shared ? PREPARATION_BONUS : -PREPARATION_PENALTY;
  }
  return score;
}

export interface SearchDoc {
  id: string;
  name: string;
  /** Texto extra pesquisável (ex.: marca); entra nos termos do nome. */
  extra?: string;
  isFavorite?: boolean;
  /** ISO; mais recente primeiro no desempate. */
  lastUsedAt?: string | null;
}

export interface SearchIndex<T extends SearchDoc> {
  entries: readonly { doc: T; tokens: string[] }[];
}

export function createSearchIndex<T extends SearchDoc>(docs: readonly T[]): SearchIndex<T> {
  return {
    entries: docs.map((doc) => ({
      doc,
      tokens: tokenize(doc.extra ? `${doc.name} ${doc.extra}` : doc.name),
    })),
  };
}

export interface SearchResult<T extends SearchDoc> {
  doc: T;
  score: number;
}

const SCORE_EPSILON = 1e-9;

export function search<T extends SearchDoc>(
  index: SearchIndex<T>,
  query: string,
  limit = 50,
): SearchResult<T>[] {
  const q = tokenize(query);
  if (q.length === 0) return [];
  const results: SearchResult<T>[] = [];
  for (const { doc, tokens } of index.entries) {
    const score = scoreTokens(q, tokens);
    if (score > 0) results.push({ doc, score });
  }
  results.sort((a, b) => {
    if (Math.abs(a.score - b.score) > SCORE_EPSILON) return b.score - a.score;
    const fav = Number(Boolean(b.doc.isFavorite)) - Number(Boolean(a.doc.isFavorite));
    if (fav !== 0) return fav;
    const recentA = a.doc.lastUsedAt ?? '';
    const recentB = b.doc.lastUsedAt ?? '';
    if (recentA !== recentB) return recentA < recentB ? 1 : -1;
    return a.doc.name.length - b.doc.name.length || a.doc.name.localeCompare(b.doc.name, 'pt-BR');
  });
  return results.slice(0, limit);
}
