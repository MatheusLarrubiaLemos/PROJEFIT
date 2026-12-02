import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { goalStatus, type DaySummary } from '@/core/diary';
import { NUTRIENTS, type NutrientCode } from '@/core/nutrients';
import { isPartialCoverage } from '@/core/portion';
import type { DailyTargets } from '@/core/daily-targets';
import { formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import { Card } from '@/ui/components/card';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing, statusColors } from '@/ui/theme';

type HighlightKey = keyof typeof t.diary.highlights;

interface HighlightDef {
  key: HighlightKey;
  code: NutrientCode;
  kind: 'min' | 'max';
  goal: (targets: DailyTargets) => number;
}

/** Fibra (meta mínima), sódio e açúcar adicionado (limites da OMS) — §8.3 e §5.4. */
const HIGHLIGHTS: HighlightDef[] = [
  { key: 'fiber', code: 'fiber_g', kind: 'min', goal: (tg) => tg.fiberG },
  { key: 'sodium', code: 'sodium_mg', kind: 'max', goal: (tg) => tg.limits.sodiumMaxMg },
  { key: 'sugar', code: 'added_sugars_g', kind: 'max', goal: (tg) => tg.limits.freeSugarsMaxG },
];

const amount = (code: NutrientCode, value: number) =>
  `${formatNumber(value, NUTRIENTS[code].unit === 'mg' ? 0 : 1)} ${NUTRIENTS[code].unit}`;

/** Destaques do dia (§8.3): cor pelo limite da OMS, sempre com ícone e texto. */
export function HighlightsCard({
  summary,
  targets,
}: {
  summary: DaySummary;
  targets: DailyTargets;
}) {
  const colors = useTheme();
  return (
    <Card title={t.diary.highlightsTitle} testID="highlights-card">
      {HIGHLIGHTS.map((h) => {
        const coverage = summary.coverage[h.code];
        const value = summary.totals[h.code];
        const goal = h.goal(targets);
        const known = value !== undefined && coverage > 0;
        const status = known ? goalStatus(value, { kind: h.kind, value: goal }) : null;
        const look =
          status === null
            ? { icon: 'help-circle-outline' as const, color: colors.textSecondary, text: '' }
            : status === 'above_limit'
              ? {
                  icon: 'alert-circle' as const,
                  color: statusColors.attention,
                  text: t.diary.statusText.above,
                }
              : status === 'below'
                ? {
                    icon: 'progress-clock' as const,
                    color: colors.textSecondary,
                    text: t.diary.statusText.below,
                  }
                : {
                    icon: 'check-circle' as const,
                    color: statusColors.good,
                    text: h.kind === 'min' ? t.diary.statusText.reached : t.diary.statusText.within,
                  };
        return (
          <View key={h.key} style={styles.row} testID={`highlight-${h.key}`}>
            <MaterialCommunityIcons name={look.icon} size={22} color={look.color} />
            <View style={styles.texts}>
              <Text style={[styles.label, { color: colors.text }]}>
                {`${t.diary.highlights[h.key]}: ${
                  known
                    ? t.diary.highlightValue(amount(h.code, value), amount(h.code, goal))
                    : t.diary.noData
                }`}
              </Text>
              {known ? (
                <Text style={[styles.status, { color: colors.textSecondary }]}>
                  {isPartialCoverage(coverage)
                    ? `${look.text} · ${t.diary.partialData(formatPct(coverage * 100))}`
                    : look.text}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t.diary.sugarNote}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  texts: { flex: 1 },
  label: { fontSize: fontSize.body },
  status: { fontSize: fontSize.small },
  note: { fontSize: fontSize.caption, lineHeight: 18 },
});
