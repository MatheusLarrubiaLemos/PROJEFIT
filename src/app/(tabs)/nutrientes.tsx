import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { buildNutrientReport } from '@/core/nutrient-report';
import { NUTRIENTS, type NutrientCode } from '@/core/nutrients';
import type { IsoDate } from '@/core/types';
import { DateSelector } from '@/features/diary/date-selector';
import { MacroCompareCard } from '@/features/nutrients/compare-card';
import { NutrientRow } from '@/features/nutrients/nutrient-row';
import { periodRange, useReportItems, type ReportPeriod } from '@/features/nutrients/report-data';
import { rowView, SECTIONS } from '@/features/nutrients/row-view';
import { useProfileOverview } from '@/features/profile/use-profile';
import { formatLongDate, formatShortDate } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';

/**
 * Nutrientes (§8.7): dia ou semana (média por dia registrado), rosca comparativa e a tabela de
 * todos os nutrientes com meta ou limite, % , estado e cobertura. Toque → quem mais contribuiu.
 */
export default function NutrientsScreen() {
  const colors = useTheme();
  const today = useToday();
  // `null` = acompanha o dia de hoje (vira à meia-noite), como no diário (D-067).
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const [period, setPeriod] = useState<ReportPeriod>('day');
  const date = picked ?? today;
  const overview = useProfileOverview();
  const items = useReportItems(date, period);
  if (!overview) return null;

  const report = buildNutrientReport(items, overview.targets);
  const views = report.rows.map(rowView);
  const aboveUl = report.rows
    .filter((r) => r.status === 'above_ul')
    .map((r) => t.nutrients[r.code]);
  // Nutrientes com meta ou limite (mesmo sem metas calculadas, por exemplo sem peso registrado).
  const incomplete = report.rows.some(
    (r) => NUTRIENTS[r.code].goalType !== 'info' && (r.partial || r.value === undefined),
  );
  const { from } = periodRange(date, period);
  const week = period === 'week';
  const open = (code: NutrientCode) =>
    router.push({ pathname: '/nutrientes/[code]', params: { code, date, period } });

  return (
    <Screen testID="nutrients-screen">
      <SegmentedControl
        options={[
          { key: 'day', label: t.nutrientsScreen.periods.day },
          { key: 'week', label: t.nutrientsScreen.periods.week },
        ]}
        value={period}
        onChange={setPeriod}
        accessibilityLabel={t.nutrientsScreen.periodsA11y}
        testID="nutrients-period"
      />
      <DateSelector
        date={date}
        today={today}
        onChange={(d) => setPicked(d === today ? null : d)}
        step={week ? 7 : 1}
        previousLabel={week ? t.nutrientsScreen.previousWeek : t.diary.previousDay}
        nextLabel={week ? t.nutrientsScreen.nextWeek : t.diary.nextDay}
        dateA11y={
          week
            ? (long) => t.nutrientsScreen.weekA11y(formatLongDate(from), long)
            : t.nutrientsScreen.dayA11y
        }
      />
      {week ? (
        <Text style={[styles.note, { color: colors.textSecondary }]} testID="nutrients-week-range">
          {`${t.nutrientsScreen.weekRange(formatShortDate(from), formatShortDate(date))} · ${t.nutrientsScreen.loggedDays(report.loggedDays)}. ${t.nutrientsScreen.weekNote}`}
        </Text>
      ) : null}
      {report.loggedDays === 0 ? (
        <Card testID="nutrients-empty">
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {week ? t.nutrientsScreen.emptyWeek : t.nutrientsScreen.emptyDay}
          </Text>
          <Button
            label={t.nutrientsScreen.openDiary}
            variant="secondary"
            onPress={() => router.navigate('/')}
          />
        </Card>
      ) : (
        <>
          {overview.targets ? null : <Banner message={t.nutrientsScreen.noTargets} />}
          {aboveUl.length > 0 ? (
            <Banner
              tone="warning"
              message={t.nutrientsScreen.ulAlert(aboveUl.join(', '))}
              testID="nutrients-ul-alert"
            />
          ) : null}
          <MacroCompareCard report={report} period={period} />
          {incomplete ? (
            <Banner message={t.nutrientsScreen.coverageNote} testID="nutrients-coverage-note" />
          ) : null}
          {SECTIONS.map((section) => (
            <Card
              key={section.key}
              title={t.nutrientsScreen.sections[section.key]}
              testID={`nutrients-section-${section.key}`}>
              {views
                .filter((v) => section.groups.includes(NUTRIENTS[v.code].group))
                .map((v) => (
                  <NutrientRow key={v.code} view={v} onPress={() => open(v.code)} />
                ))}
            </Card>
          ))}
        </>
      )}
      <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>{t.disclaimer}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: fontSize.small, lineHeight: 20 },
  disclaimer: { fontSize: fontSize.caption, textAlign: 'center', paddingHorizontal: spacing.two },
});
