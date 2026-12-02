/**
 * Fatias das três pizzas do dia (§9): Macros, Refeições e Alimentos. Só montagem para a tela;
 * os números vêm do resumo do dia (src/core/diary).
 */
import { pieWithOthers, type DaySummary } from '@/core/diary';
import { MEALS } from '@/core/meals';
import type { MacroTargets } from '@/core/targets';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import type { DonutSlice } from '@/ui/charts/macro-donut';
import type { MacroColors } from '@/ui/theme';

import { formatGramsShort } from './format';

const share = (value: number, total: number) => (total > 0 ? (value / total) * 100 : 0);

/** Macros pela energia (P×4, C×4, G×9, álcool×7 se houver), com "consumido/meta g (%)". */
export function dayMacroSlices(
  summary: DaySummary,
  goals: Pick<MacroTargets, 'proteinG' | 'carbsG' | 'fatG'> | null,
  colors: MacroColors,
): DonutSlice[] {
  const { kcal, pct } = summary.macros;
  const grams = {
    protein: summary.totals.protein_g,
    carbs: summary.totals.carbs_g,
    fat: summary.totals.fat_g,
    alcohol: summary.totals.alcohol_g,
  };
  const goalG = goals ? { protein: goals.proteinG, carbs: goals.carbsG, fat: goals.fatG } : null;
  const keys = [
    'protein',
    'carbs',
    'fat',
    ...(kcal.alcohol > 0 ? ['alcohol' as const] : []),
  ] as const;
  return keys.map((key) => {
    const consumed = formatGramsShort(grams[key]);
    const percent = formatPct(pct[key]);
    const goal = key === 'alcohol' || !goalG ? null : formatNumber(goalG[key], 0);
    return {
      key,
      label: t.macros[key],
      value: kcal[key],
      color: colors[key],
      detail:
        goal !== null
          ? t.diary.macroLegend(consumed, goal, percent)
          : t.diary.macroLegendNoGoal(consumed, percent),
    };
  });
}

/** kcal por refeição; refeições vazias somem (§9 MealPie). */
export function dayMealSlices(
  summary: DaySummary,
  colors: Record<(typeof MEALS)[number], string>,
): DonutSlice[] {
  return MEALS.filter((meal) => summary.meals[meal].kcal > 0).map((meal) => {
    const kcal = summary.meals[meal].kcal;
    return {
      key: meal,
      label: t.diary.meals[meal],
      value: kcal,
      color: colors[meal],
      detail: t.diary.kcalShare(
        `${formatNumber(kcal, 0)} kcal`,
        formatPct(share(kcal, summary.kcal)),
      ),
    };
  });
}

/** Alimentos com mais kcal + "Outros", no máximo 5 fatias (§9 FoodPie). */
export function dayFoodSlices(
  summary: DaySummary,
  rankColors: readonly string[],
  othersColor: string,
): DonutSlice[] {
  const pie = pieWithOthers(
    summary.foods.map((f) => ({ key: f.key, label: f.name, value: f.kcal })),
    5,
  );
  const slices: DonutSlice[] = pie.shown.map((food, i) => ({
    ...food,
    color: rankColors[i] ?? othersColor,
    detail: t.diary.kcalShare(
      `${formatNumber(food.value, 0)} kcal`,
      formatPct(share(food.value, summary.kcal)),
    ),
  }));
  if (pie.othersCount > 0) {
    slices.push({
      key: 'others',
      label: t.diary.others,
      value: pie.othersValue,
      color: othersColor,
      detail: `${t.diary.othersDetail(pie.othersCount)} · ${t.diary.kcalShare(
        `${formatNumber(pie.othersValue, 0)} kcal`,
        formatPct(share(pie.othersValue, summary.kcal)),
      )}`,
    });
  }
  return slices;
}

/** Descrição para o leitor de tela: "Proteína 36 por cento, …". */
export function spokenShares(slices: readonly DonutSlice[]): string {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  return slices
    .map((s) => t.diary.pctSpoken(s.label, formatNumber(share(s.value, total), 0)))
    .join(', ');
}
