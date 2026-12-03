import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { isValidIsoDate } from '@/core/age';
import type { DailyTargets } from '@/core/daily-targets';
import { buildNutrientReport, nutrientContributors, type ReportItem } from '@/core/nutrient-report';
import { isNutrientCode, type NutrientCode } from '@/core/nutrients';
import type { IsoDate } from '@/core/types';
import { formatDayLabel, formatPct, formatShortDate } from '@/i18n/format';
import { useToneColor } from '@/features/nutrients/nutrient-row';
import { isReportPeriod, periodRange, useReportItems } from '@/features/nutrients/report-data';
import { formatNutrient, referenceLines, rowView } from '@/features/nutrients/row-view';
import { useProfileOverview } from '@/features/profile/use-profile';
import { t } from '@/i18n';
import { NutrientBar } from '@/ui/charts/nutrient-bar';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Notas fixas por nutriente (fonte dos dados ou da comparação). */
const NOTES: Partial<Record<NutrientCode, string>> = {
  niacin_mg: t.nutrientsScreen.notes.niacin,
  added_sugars_g: t.nutrientsScreen.notes.addedSugars,
};

/**
 * Detalhe de um nutriente (§8.7): valor no período, meta ou limite com a fonte, limite superior
 * (UL) e o escopo dele, cobertura e os alimentos que mais contribuíram.
 */
export default function NutrientDetailScreen() {
  const params = useLocalSearchParams<{ code: string; date?: string; period?: string }>();
  const today = useToday();
  const rawCode = first(params.code) ?? '';
  const rawDate = first(params.date);
  const rawPeriod = first(params.period);
  const date = rawDate && isValidIsoDate(rawDate) ? rawDate : today;
  const period = isReportPeriod(rawPeriod) ? rawPeriod : 'day';
  const overview = useProfileOverview();
  const items = useReportItems(date, period);
  if (!overview || !isNutrientCode(rawCode)) return null;
  return (
    <NutrientDetail
      code={rawCode}
      items={items}
      targets={overview.targets}
      date={date}
      today={today}
      week={period === 'week'}
    />
  );
}

function NutrientDetail({
  code,
  items,
  targets,
  date,
  today,
  week,
}: {
  code: NutrientCode;
  items: readonly ReportItem[];
  targets: DailyTargets | null;
  date: IsoDate;
  today: IsoDate;
  week: boolean;
}) {
  const colors = useTheme();
  const toneColor = useToneColor();
  const report = buildNutrientReport(items, targets);
  const row = report.rows.find((r) => r.code === code);
  if (!row) return null;
  const view = rowView(row);
  const who = nutrientContributors(items, code);
  const { from } = periodRange(date, week ? 'week' : 'day');
  const s = t.nutrientsScreen;

  const lines: string[] = [];
  if (row.goal && row.goalSource) {
    lines.push(s.goalLine(s.goalSources[row.goalSource], formatNutrient(code, row.goal.value)));
  }
  if (row.upperLimit) lines.push(s.ulLine(formatNutrient(code, row.upperLimit.value)));
  if (row.ulNote) lines.push(s.ulScopes[row.ulNote.scope](formatNutrient(code, row.ulNote.value)));
  lines.push(...referenceLines(code, row.references));
  const note = NOTES[code];
  if (note) lines.push(note);
  if (row.value !== undefined) lines.push(s.coverageLine(formatPct(row.coverage * 100)));

  return (
    <Screen testID="nutrient-detail">
      <Stack.Screen options={{ title: t.nutrients[code] }} />
      <Card testID="nutrient-summary">
        <Text style={[styles.period, { color: colors.textSecondary }]}>
          {week
            ? `${s.consumedWeek} · ${s.weekRange(formatShortDate(from), formatShortDate(date))}`
            : `${s.consumedDay} · ${formatDayLabel(date, today)}`}
        </Text>
        <Text style={[styles.amount, { color: colors.text }]} testID="nutrient-amount">
          {view.amount}
        </Text>
        {view.bar ? <NutrientBar {...view.bar} /> : null}
        {view.status ? (
          <View style={styles.status}>
            <MaterialCommunityIcons
              name={view.status.icon}
              size={18}
              color={toneColor(view.status.tone)}
            />
            <Text style={[styles.body, { color: colors.text }]} testID="nutrient-status">
              {[view.status.text, view.pct].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : null}
        {view.coverage ? (
          <Text style={[styles.small, { color: colors.textSecondary }]}>{view.coverage}</Text>
        ) : null}
      </Card>

      {lines.length > 0 ? (
        <Card title={s.referencesTitle} testID="nutrient-references">
          {lines.map((line) => (
            <Text key={line} style={[styles.small, { color: colors.textSecondary }]}>
              {line}
            </Text>
          ))}
        </Card>
      ) : null}

      <Card
        title={week ? s.contributorsTitleWeek : s.contributorsTitle}
        testID="nutrient-contributors">
        {who.contributors.length === 0 ? (
          <Text style={[styles.small, { color: colors.textSecondary }]}>{s.contributorsEmpty}</Text>
        ) : (
          who.contributors.map((c) => {
            const amount = formatNutrient(code, c.amount);
            // Nenhum contribuinte é zero (o core os descarta); "0%" leria como se fosse.
            const tiny = c.share * 100 < 0.5;
            const share = tiny ? s.shareUnderOne : formatPct(c.share * 100);
            const spokenShare = tiny ? s.shareUnderOneSpoken : share;
            return (
              <View
                key={c.key}
                style={[styles.contributor, { borderTopColor: colors.border }]}
                accessible
                accessibilityLabel={s.contributorA11y(c.name, amount, spokenShare)}
                testID={`contributor-${c.key}`}>
                <Text style={[styles.body, styles.flex, { color: colors.text }]}>{c.name}</Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  {`${amount} · ${share}`}
                </Text>
              </View>
            );
          })
        )}
      </Card>

      {who.missing.length > 0 ? (
        <Card title={s.missingTitle} testID="nutrient-missing">
          <Text style={[styles.small, { color: colors.textSecondary }]}>
            {who.missing.join(' · ')}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  period: { fontSize: fontSize.small },
  amount: { fontSize: fontSize.headline, fontWeight: '700' },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.half },
  body: { fontSize: fontSize.body },
  small: { fontSize: fontSize.small, lineHeight: 20 },
  flex: { flex: 1 },
  contributor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    paddingVertical: spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
