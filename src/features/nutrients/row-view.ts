/**
 * Textos de cada linha da tabela de Nutrientes (§8.7): valor, meta ou limite, %, estado e
 * cobertura. Só formatação: os números e os estados vêm do relatório do core.
 */
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { ExtraReference, NutrientReportRow } from '@/core/nutrient-report';
import { NUTRIENTS, type NutrientCode, type NutrientGroup } from '@/core/nutrients';
import { formatNumberTrim, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import type { NutrientBarKind } from '@/ui/charts/nutrient-bar';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * "2,2 mg", "0,9 mg", "3.400 mg": as casas do catálogo, sem zeros à direita. Um valor que não é
 * zero, mas arredondaria para zero, vira "<1 mg" ou "<0,01 mg" (não parece "nada").
 */
export function formatNutrient(code: NutrientCode, value: number): string {
  const { decimals, unit } = NUTRIENTS[code];
  const smallest = 10 ** -decimals;
  if (value > 0 && value < smallest / 2) return `<${formatNumberTrim(smallest, decimals)} ${unit}`;
  return `${formatNumberTrim(value, decimals)} ${unit}`;
}

export interface StatusView {
  text: string;
  icon: IconName;
  /** `attention` passou de uma meta ou limite; `good` atingiu a meta ou está dentro. */
  tone: 'good' | 'neutral' | 'attention';
}

export interface RowView {
  code: NutrientCode;
  name: string;
  /** "2,2 mg de 8 mg", "16 µg", "Sem dados". */
  amount: string;
  /** "28% da meta", "4% do limite", "1% do UL". */
  pct: string | null;
  bar: { percent: number; kind: NutrientBarKind; alert: boolean } | null;
  status: StatusView | null;
  /** "dados parciais (22%)"; `null` quando completo ou sem dados. */
  coverage: string | null;
  /** Leitor de tela: tudo o que a linha mostra, numa frase. */
  a11y: string;
}

export function statusView(row: NutrientReportRow): StatusView | null {
  const s = t.nutrientsScreen.status;
  switch (row.status) {
    case null:
      return null;
    case 'below':
      return { text: s.below, icon: 'progress-clock', tone: 'neutral' };
    case 'adequate': {
      const text = !row.goal
        ? s.withinUl
        : row.goal.kind === 'min'
          ? s.reached
          : row.goal.kind === 'max'
            ? s.withinLimit
            : s.withinGoal;
      return { text, icon: 'check-circle', tone: 'good' };
    }
    case 'above_goal':
      return { text: s.aboveGoal, icon: 'alert-circle', tone: 'attention' };
    case 'above_limit':
      return { text: s.aboveLimit, icon: 'alert-circle', tone: 'attention' };
    case 'above_ul':
      return { text: s.aboveUl, icon: 'alert-circle', tone: 'attention' };
  }
}

/** Referência com que a linha é comparada: a meta, o limite ou (retinol) o UL. */
function referenceOf(row: NutrientReportRow): number | null {
  return row.goal?.value ?? row.upperLimit?.value ?? null;
}

export function rowView(row: NutrientReportRow): RowView {
  const name = t.nutrients[row.code];
  const reference = referenceOf(row);
  const value = row.value;
  const amount =
    value === undefined
      ? t.nutrientsScreen.noData
      : reference === null
        ? formatNutrient(row.code, value)
        : t.nutrientsScreen.valueOf(
            formatNutrient(row.code, value),
            formatNutrient(row.code, reference),
          );
  const percent = row.percent;
  const pct =
    percent === null
      ? null
      : !row.goal
        ? t.nutrientsScreen.pctOfUl(formatPct(percent))
        : row.goal.kind === 'max'
          ? t.nutrientsScreen.pctOfLimit(formatPct(percent))
          : t.nutrientsScreen.pctOfGoal(formatPct(percent));
  const bar =
    percent === null
      ? null
      : {
          percent,
          kind: !row.goal || row.goal.kind === 'max' ? ('limit' as const) : row.goal.kind,
          alert: row.status === 'above_ul',
        };
  const status = statusView(row);
  const coverage = row.partial ? t.nutrientsScreen.partial(formatPct(row.coverage * 100)) : null;
  const info = value !== undefined && reference === null ? t.nutrientsScreen.info : null;
  return {
    code: row.code,
    name,
    amount,
    pct,
    bar,
    status,
    coverage,
    a11y: [name, amount, pct, status?.text ?? info, coverage].filter(Boolean).join('. '),
  };
}

/** Seções da tabela, na ordem do catálogo (§6.1). */
export const SECTIONS: readonly {
  key: keyof typeof t.nutrientsScreen.sections;
  groups: readonly NutrientGroup[];
}[] = [
  { key: 'macro', groups: ['energy', 'macro'] },
  { key: 'fat_detail', groups: ['fat_detail'] },
  { key: 'mineral', groups: ['mineral'] },
  { key: 'vitamin', groups: ['vitamin'] },
  { key: 'other', groups: ['other'] },
];

/** Linhas de apoio do detalhe: sal equivalente, AI e CDRR do sódio, OMS (potássio e fibra). */
export function referenceLines(code: NutrientCode, refs: readonly ExtraReference[]): string[] {
  return refs.map((ref) => {
    const r = t.nutrientsScreen.references;
    switch (ref.kind) {
      case 'salt_g':
        return r.salt_g(`${formatNumberTrim(ref.value, 1)} g`);
      case 'dri_ai':
        return r.dri_ai(formatNutrient(code, ref.value));
      case 'cdrr':
        return r.cdrr(formatNutrient(code, ref.value));
      case 'who_min':
        return r.who_min(formatNutrient(code, ref.value));
      case 'who_fiber':
        return r.who_fiber(formatNutrient(code, ref.value));
    }
  });
}
