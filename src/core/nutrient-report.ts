/**
 * Relatório de nutrientes (PLANO §8.7): para o dia ou para a semana, cada nutriente do catálogo
 * com o valor, a meta ou o limite, a % e o estado, a cobertura dos dados e quem mais contribuiu.
 * Puro.
 *
 * - Semana: média por **dia registrado**, como a pizza semanal do Progresso (D-076). Dias sem
 *   nada não puxam a média para baixo.
 * - Soma só o que é conhecido; a cobertura diz quanto da energia vem de itens com o dado (§6.1).
 * - Limite superior (UL) só onde o escopo vale para a comida (§5.5). Vitamina A: o UL é comparado
 *   com o retinol (vitamina A pré-formada).
 * - Meta aproximada (energia, carboidrato e gordura): até a meta fica "dentro"; acima dela,
 *   "acima da meta", como o card de calorias (D-100).
 */
import type { DailyTargets } from './daily-targets';
import { foodKeyOf, goalStatus } from './diary';
import { SODIUM_CDRR_MG, type DriValue, type UlScope } from './dri';
import { nutrientGoals, percentOfGoal, type NutrientGoal } from './goals';
import {
  macroEnergySplit,
  NUTRIENT_CODES,
  NUTRIENTS,
  type MacroEnergySplit,
  type NutrientCode,
  type NutrientGroup,
  type NutrientMap,
} from './nutrients';
import { isPartialCoverage, nutrientCoverage, totalsWithCoverage } from './portion';
import { WHO_FIBER_G, WHO_POTASSIUM_MIN_MG } from './targets';
import type { IsoDate } from './types';
import { PER_GRAM, SALT_PER_SODIUM } from './units';

/** Item do diário no período, com a cópia congelada dos nutrientes da porção (§4). */
export interface ReportItem {
  date: IsoDate;
  name: string;
  /** `null` na adição rápida (sem alimento da base). */
  foodId: string | null;
  nutrients: NutrientMap;
}

/** De onde vem a meta: plano da pessoa (§5.3–§5.4), OMS ou DRI (RDA/AI, §5.5). */
export type GoalSource = 'calories' | 'macros' | 'fiber' | 'who' | 'rda' | 'ai';

/**
 * Estado do valor (§8.7: abaixo · adequado · acima do limite). "Acima" se divide pelo que foi
 * ultrapassado: a meta aproximada, um limite (OMS) ou o limite superior (UL).
 */
export type ReportStatus = 'below' | 'adequate' | 'above_goal' | 'above_limit' | 'above_ul';

export interface UlInfo {
  value: number;
  scope: UlScope;
}

/**
 * Outras referências da §5.4–§5.5, só informativas: o sal equivalente ao limite de sódio, a AI e a
 * CDRR do sódio (a meta é o limite da OMS, D-062), a recomendação da OMS para potássio e a da OMS
 * para fibra (a meta é o maior valor entre ela e a AI do IOM).
 */
export type ExtraReference =
  | { kind: 'salt_g'; value: number }
  | { kind: 'dri_ai'; value: number }
  | { kind: 'cdrr'; value: number }
  | { kind: 'who_min'; value: number }
  | { kind: 'who_fiber'; value: number };

export interface NutrientReportRow {
  code: NutrientCode;
  group: NutrientGroup;
  /** Total do dia ou média por dia registrado; `undefined` quando nenhum item tem o dado. */
  value: number | undefined;
  /** Meta mínima, meta aproximada ou limite do dia; `undefined` nos informativos. */
  goal: NutrientGoal | undefined;
  goalSource: GoalSource | null;
  /** UL comparado com o valor desta linha (escopo "total", ou o retinol da vitamina A). */
  upperLimit: UlInfo | null;
  /**
   * UL que não se compara com esta linha: vale só para suplementos, formas sintéticas, ácido
   * fólico ou uso farmacológico, ou (vitamina A) é comparado pelo retinol.
   */
  ulNote: UlInfo | null;
  /** % da meta (ou do UL, quando ele é a única referência, como no retinol); `null` sem dado. */
  percent: number | null;
  status: ReportStatus | null;
  /** Cobertura (0–1): fração da energia que vem de itens com o dado. */
  coverage: number;
  /** "Dados parciais (X%)": há valor, mas nem todos os itens têm o dado. */
  partial: boolean;
  references: ExtraReference[];
}

export interface NutrientReport {
  /** Dias com pelo menos um item (1 no dia registrado; até 7 na semana). */
  loggedDays: number;
  rows: NutrientReportRow[];
  /** Energia dos macros consumidos, por dia: anel externo da rosca comparativa (§9). */
  macros: MacroEnergySplit;
  /** Energia das metas de macros: anel interno; `null` sem metas. */
  targetMacros: MacroEnergySplit | null;
}

/** Fonte das metas que não vêm da tabela de DRIs (§5.3–§5.4). */
const PLAN_SOURCES: Partial<Record<NutrientCode, GoalSource>> = {
  energy_kcal: 'calories',
  protein_g: 'macros',
  carbs_g: 'macros',
  fat_g: 'macros',
  fiber_g: 'fiber',
  added_sugars_g: 'who',
  sat_fat_g: 'who',
  trans_fat_g: 'who',
  sodium_mg: 'who',
  potassium_mg: 'ai',
};

/** Cada meta com a sua fonte: as da §5.3–§5.4 e, para os micros, RDA ou AI (§5.5). */
function goalsWithSources(
  targets: DailyTargets,
): Partial<Record<NutrientCode, { goal: NutrientGoal; source: GoalSource }>> {
  const driKinds = new Map(targets.micros.map((dri) => [dri.code as NutrientCode, dri.kind]));
  const out: Partial<Record<NutrientCode, { goal: NutrientGoal; source: GoalSource }>> = {};
  for (const [code, goal] of Object.entries(nutrientGoals(targets)) as [
    NutrientCode,
    NutrientGoal,
  ][]) {
    out[code] = {
      goal,
      source: PLAN_SOURCES[code] ?? (driKinds.get(code) === 'AI' ? 'ai' : 'rda'),
    };
  }
  return out;
}

/** Onde cada UL entra: comparado com uma linha (escopo total, retinol) ou só como nota. */
function upperLimitsByRow(targets: DailyTargets) {
  const compared: Partial<Record<NutrientCode, UlInfo>> = {};
  const notes: Partial<Record<NutrientCode, UlInfo>> = {};
  for (const ul of targets.upperLimits) {
    const info = { value: ul.value, scope: ul.scope };
    if (ul.alertFromDiary) compared[ul.compareWith] = info;
    if (!ul.alertFromDiary || ul.compareWith !== ul.code) notes[ul.code] = info;
  }
  return { compared, notes };
}

function extraReferences(
  code: NutrientCode,
  goal: NutrientGoal | undefined,
  driValues: ReadonlyMap<NutrientCode, DriValue>,
): ExtraReference[] {
  switch (code) {
    case 'sodium_mg': {
      const refs: ExtraReference[] = [];
      if (goal) refs.push({ kind: 'salt_g', value: (goal.value * SALT_PER_SODIUM) / PER_GRAM.mg });
      const ai = driValues.get(code);
      if (ai) refs.push({ kind: 'dri_ai', value: ai.value });
      refs.push({ kind: 'cdrr', value: SODIUM_CDRR_MG });
      return refs;
    }
    case 'potassium_mg':
      return [{ kind: 'who_min', value: WHO_POTASSIUM_MIN_MG }];
    case 'fiber_g':
      return [{ kind: 'who_fiber', value: WHO_FIBER_G }];
    default:
      return [];
  }
}

/** Tolerância de ponto flutuante, a mesma de `goalStatus`. */
const EPSILON = 1e-9;

function statusOf(
  value: number | undefined,
  goal: NutrientGoal | undefined,
  upperLimit: UlInfo | null,
): ReportStatus | null {
  if (value === undefined) return null;
  if (upperLimit && value > upperLimit.value + EPSILON) return 'above_ul';
  if (!goal) return upperLimit ? 'adequate' : null;
  if (goal.kind === 'target') return value > goal.value + EPSILON ? 'above_goal' : 'adequate';
  return goalStatus(value, { kind: goal.kind, value: goal.value });
}

/** Dias distintos com registro. */
export function countLoggedDays(items: readonly Pick<ReportItem, 'date'>[]): number {
  return new Set(items.map((i) => i.date)).size;
}

/**
 * Relatório do período: com os itens de um dia, os totais do dia; com os de uma semana, a média
 * por dia registrado. Sem metas (ainda sem pesagem), as linhas ficam sem meta e sem estado.
 */
export function buildNutrientReport(
  items: readonly ReportItem[],
  targets: DailyTargets | null,
): NutrientReport {
  const loggedDays = countLoggedDays(items);
  const perDay = (v: number) => (loggedDays > 0 ? v / loggedDays : 0);
  const { totals, coverage } = totalsWithCoverage(items.map((i) => i.nutrients));
  const goals = targets ? goalsWithSources(targets) : {};
  const ul = targets ? upperLimitsByRow(targets) : { compared: {}, notes: {} };
  const driValues = new Map<NutrientCode, DriValue>(
    (targets?.micros ?? []).map((dri) => [dri.code, dri]),
  );

  const rows = NUTRIENT_CODES.map((code): NutrientReportRow => {
    const total = totals[code];
    const value = total === undefined ? undefined : perDay(total);
    const goal = goals[code]?.goal;
    const upperLimit = ul.compared[code] ?? null;
    let percent: number | null = null;
    if (value !== undefined) {
      percent = goal
        ? percentOfGoal(value, goal)
        : upperLimit
          ? (value / upperLimit.value) * 100
          : null;
    }
    return {
      code,
      group: NUTRIENTS[code].group,
      value,
      goal,
      goalSource: goals[code]?.source ?? null,
      upperLimit,
      ulNote: ul.notes[code] ?? null,
      percent,
      status: statusOf(value, goal, upperLimit),
      coverage: coverage[code],
      partial: value !== undefined && isPartialCoverage(coverage[code]),
      references: extraReferences(code, goal, driValues),
    };
  });

  return {
    loggedDays,
    rows,
    macros: macroEnergySplit({
      protein_g: perDay(totals.protein_g ?? 0),
      carbs_g: perDay(totals.carbs_g ?? 0),
      fat_g: perDay(totals.fat_g ?? 0),
      alcohol_g: perDay(totals.alcohol_g ?? 0),
    }),
    targetMacros: targets
      ? macroEnergySplit({
          protein_g: targets.macros.proteinG,
          carbs_g: targets.macros.carbsG,
          fat_g: targets.macros.fatG,
        })
      : null,
  };
}

export interface Contributor {
  key: string;
  name: string;
  /** Quantidade por dia (média por dia registrado na semana). */
  amount: number;
  /** Fração (0–1) do total do nutriente. */
  share: number;
}

export interface NutrientContributors {
  code: NutrientCode;
  loggedDays: number;
  /** Total por dia; `undefined` quando nenhum item tem o dado. */
  total: number | undefined;
  coverage: number;
  /** Alimentos que somaram algo, do maior para o menor. */
  contributors: Contributor[];
  /** Alimentos sem esse dado (não entram na soma), em ordem alfabética. */
  missing: string[];
}

/**
 * "Quem mais contribuiu" (§8.7): cada alimento do período, somando todas as vezes em que aparece
 * (mesma chave da pizza de alimentos). Valores zero ficam de fora da lista; itens sem o dado
 * aparecem à parte, porque a soma não os inclui.
 */
export function nutrientContributors(
  items: readonly ReportItem[],
  code: NutrientCode,
): NutrientContributors {
  const loggedDays = countLoggedDays(items);
  // Com algum valor somado há pelo menos um dia registrado.
  const days = Math.max(loggedDays, 1);
  const amounts = new Map<string, { name: string; amount: number }>();
  const missing = new Map<string, string>();
  let sum = 0;
  let known = false;
  for (const item of items) {
    const key = foodKeyOf(item);
    const value = item.nutrients[code];
    if (value === undefined) {
      if (!missing.has(key)) missing.set(key, item.name);
      continue;
    }
    known = true;
    sum += value;
    const entry = amounts.get(key);
    if (entry) entry.amount += value;
    else amounts.set(key, { name: item.name, amount: value });
  }
  const contributors = [...amounts.entries()]
    // Só quem somou algo; assim `sum` > 0 em toda fração.
    .filter(([, e]) => e.amount > 0)
    .map(([key, e]) => ({ key, name: e.name, amount: e.amount / days, share: e.amount / sum }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'pt-BR'));
  return {
    code,
    loggedDays,
    total: known ? sum / days : undefined,
    coverage: nutrientCoverage(
      items.map((i) => i.nutrients),
      code,
    ),
    contributors,
    // Um alimento com o dado em algum registro já está na soma; não aparece também como "sem dado".
    missing: [...missing.entries()]
      .filter(([key]) => !amounts.has(key))
      .map(([, name]) => name)
      .sort((a, b) => a.localeCompare(b, 'pt-BR')),
  };
}
