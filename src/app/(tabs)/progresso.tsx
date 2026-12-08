import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays } from '@/core/age';
import type { DailyTargets } from '@/core/daily-targets';
import {
  adherence,
  averageLoggedKcal,
  seriesInRange,
  WEIGHT_RANGE_DAYS,
  type WeightRange,
} from '@/core/progress';
import { RAPID_LOSS_PCT_PER_WEEK } from '@/core/safety';
import type { IsoDate } from '@/core/types';
import type { GoalForecast } from '@/core/weight-trend';
import type { ProfileRow } from '@/db/schema';
import { spokenShares } from '@/features/diary/day-slices';
import { AdaptiveCard } from '@/features/progress/adaptive-card';
import { useIntakeProgress, useWeightProgress } from '@/features/progress/use-progress';
import { StatTile } from '@/features/progress/stat-tile';
import { weekMacroSlices } from '@/features/progress/week-slices';
import { BmiCard } from '@/features/profile/bmi-card';
import { useProfileOverview } from '@/features/profile/use-profile';
import {
  formatDayLabel,
  formatKcal,
  formatKg,
  formatNumber,
  formatPct,
  formatShortDate,
} from '@/i18n/format';
import { t } from '@/i18n';
import { CalorieBars } from '@/ui/charts/calorie-bars';
import { MacroDonut } from '@/ui/charts/macro-donut';
import { WeightChart } from '@/ui/charts/weight-chart';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, macroColors, minTouchTarget, spacing } from '@/ui/theme';
import { ToastHost } from '@/ui/toast';

const RANGES: WeightRange[] = ['1M', '3M', '6M', '1A', 'all'];
const HISTORY_PAGE = 10;

/** Progresso (§8.6): peso, estatísticas, IMC, calorias por dia, pizza da semana e histórico. */
export default function ProgressScreen() {
  const today = useToday();
  const overview = useProfileOverview();
  if (!overview) return null;
  return (
    <Progress
      profile={overview.profile}
      targets={overview.targets}
      ageYears={overview.ageYears}
      weightKg={overview.weightKg}
      today={today}
    />
  );
}

function forecastText(forecast: GoalForecast | null, today: IsoDate): string {
  const f = t.progress.forecast;
  if (!forecast) return f.noGoal;
  if (forecast.status === 'ok') return f.ok(formatDayLabel(forecast.date, today));
  return f[forecast.status];
}

function signedKg(kg: number | null, decimals = 1): string {
  if (kg === null) return t.progress.noValue;
  const text = formatKg(Math.abs(kg), decimals);
  return kg < 0 ? `−${text}` : kg > 0 ? `+${text}` : text;
}

function Progress({
  profile,
  targets,
  ageYears,
  weightKg,
  today,
}: {
  profile: ProfileRow;
  targets: DailyTargets | null;
  ageYears: number;
  weightKg: number | null;
  today: IsoDate;
}) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const [range, setRange] = useState<WeightRange>('3M');
  const [calorieDays, setCalorieDays] = useState<7 | 30>(7);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE);
  const w = useWeightProgress(profile, today);
  const intake = useIntakeProgress(today, calorieDays);

  const points = seriesInRange(w.series, range, today);
  const fromDate =
    range === 'all'
      ? (w.series[0]?.date ?? today)
      : addDays(today, -(WEIGHT_RANGE_DAYS[range] - 1));
  const first = points[0];
  const last = points[points.length - 1];
  const stats = w.stats;
  const logged = adherence(intake.days);
  const averageKcal = averageLoggedKcal(intake.days);
  const history = [...w.weights].reverse();
  const goalKcal = targets?.calories.kcal ?? null;
  const weekSlices = weekMacroSlices(intake.week, macroColors[scheme]);

  return (
    <View style={styles.flex}>
      <Screen testID="progress-screen">
        {w.rapidLoss ? (
          <Banner
            tone="warning"
            message={t.progress.rapidLoss(formatPct(RAPID_LOSS_PCT_PER_WEEK, 1))}
            testID="rapid-loss"
          />
        ) : null}

        <Card title={t.progress.chartTitle} testID="weight-card">
          <SegmentedControl
            options={RANGES.map((key) => ({ key, label: t.progress.ranges[key] }))}
            value={range}
            onChange={setRange}
            accessibilityLabel={t.progress.rangesA11y}
            testID="weight-ranges"
          />
          {points.length > 0 && first && last ? (
            <WeightChart
              points={points}
              fromDate={fromDate}
              toDate={today}
              targetKg={w.targetKg}
              healthy={w.healthy}
              labels={t.progress.legend}
              formatTick={formatShortDate}
              formatSelected={(p) =>
                t.progress.selected(
                  formatDayLabel(p.date, today),
                  formatKg(p.weightKg),
                  formatKg(p.trendKg),
                )
              }
              accessibilityLabel={t.progress.chartA11y(
                formatShortDate(first.date),
                formatShortDate(last.date),
                formatKg(first.weightKg),
                formatKg(last.weightKg),
                formatKg(last.trendKg),
              )}
            />
          ) : (
            <Text style={[styles.note, { color: colors.textSecondary }]}>
              {t.progress.chartEmpty}
            </Text>
          )}
          <Button
            label={t.progress.register}
            onPress={() => router.push('/progresso/registrar')}
            testID="register-weight"
          />
        </Card>

        {stats ? (
          <View style={styles.tiles}>
            <StatTile
              label={t.progress.stats.current}
              value={formatKg(stats.currentKg)}
              testID="stat-current"
            />
            <StatTile
              label={t.progress.stats.trend}
              value={formatKg(stats.trendKg)}
              testID="stat-trend"
            />
            <StatTile
              label={stats.totalLostKg >= 0 ? t.progress.stats.lost : t.progress.stats.gained}
              value={formatKg(Math.abs(stats.totalLostKg))}
              testID="stat-lost"
            />
            <StatTile
              label={t.progress.stats.rate}
              value={
                stats.weeklyRateKg === null
                  ? t.progress.noValue
                  : t.progress.ratePerWeek(signedKg(stats.weeklyRateKg, 2))
              }
              testID="stat-rate"
            />
            <StatTile
              label={t.progress.stats.change7}
              value={signedKg(stats.change7dKg)}
              testID="stat-7d"
            />
            <StatTile
              label={t.progress.stats.change30}
              value={signedKg(stats.change30dKg)}
              testID="stat-30d"
            />
            <StatTile
              label={t.progress.stats.forecast}
              value={forecastText(w.forecast, today)}
              testID="stat-forecast"
            />
            {stats.goalProgressPct !== null ? (
              <StatTile
                label={t.progress.stats.goalProgress}
                value={formatPct(stats.goalProgressPct)}
                testID="stat-goal"
              />
            ) : null}
          </View>
        ) : null}

        {targets ? <BmiCard targets={targets} /> : null}
        {weightKg !== null ? (
          <AdaptiveCard profile={profile} ageYears={ageYears} weightKg={weightKg} today={today} />
        ) : null}

        <Card title={t.progress.caloriesTitle} testID="calories-card">
          <SegmentedControl
            options={[
              { key: '7', label: t.progress.calorieRanges[7] },
              { key: '30', label: t.progress.calorieRanges[30] },
            ]}
            value={String(calorieDays) as '7' | '30'}
            onChange={(key) => setCalorieDays(key === '7' ? 7 : 30)}
            accessibilityLabel={t.progress.calorieRangesA11y}
            testID="calorie-ranges"
          />
          <CalorieBars
            days={intake.days}
            goalKcal={goalKcal}
            goalLabel={goalKcal !== null ? t.progress.goalLine(formatNumber(goalKcal, 0)) : ''}
            formatTick={(date) => String(Number(date.slice(8)))}
            formatSelected={(day) =>
              t.progress.barSelected(
                formatDayLabel(day.date, today),
                day.logged ? formatKcal(day.kcal) : t.progress.notLogged,
              )
            }
            accessibilityLabel={t.progress.barsA11y(
              calorieDays,
              logged.logged,
              formatKcal(averageKcal),
              goalKcal !== null ? formatKcal(goalKcal) : t.progress.noValue,
            )}
          />
          <Text style={[styles.note, { color: colors.textSecondary }]} testID="adherence">
            {t.progress.adherence(logged.logged, logged.total)}
          </Text>
        </Card>

        <Card title={t.progress.weeklyPieTitle} testID="week-pie-card">
          {intake.week.days > 0 && intake.week.totalKcal > 0 ? (
            <>
              <MacroDonut
                slices={weekSlices}
                centerValue={formatNumber(intake.week.totalKcal, 0)}
                centerLabel={t.progress.kcalPerDay}
                accessibilityLabel={t.diary.macrosA11y(spokenShares(weekSlices))}
                testID="week-pie"
              />
              <Text style={[styles.note, { color: colors.textSecondary }]}>
                {t.progress.weeklyPieDays(intake.week.days)}
              </Text>
            </>
          ) : (
            <Text style={[styles.note, { color: colors.textSecondary }]}>
              {t.progress.weeklyPieEmpty}
            </Text>
          )}
        </Card>

        <Card title={t.progress.historyTitle} testID="history-card">
          {history.length === 0 ? (
            <Text style={[styles.note, { color: colors.textSecondary }]}>
              {t.progress.historyEmpty}
            </Text>
          ) : (
            history.slice(0, historyLimit).map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() =>
                  router.push({ pathname: '/progresso/pesagem/[id]', params: { id: entry.id } })
                }
                accessibilityRole="button"
                accessibilityLabel={t.progress.historyItemA11y(
                  formatDayLabel(entry.date, today),
                  formatKg(entry.weightKg),
                )}
                style={[styles.historyRow, { borderBottomColor: colors.border }]}
                testID={`weight-${entry.id}`}>
                <View style={styles.flex}>
                  <Text style={[styles.historyDate, { color: colors.text }]}>
                    {formatDayLabel(entry.date, today)}
                  </Text>
                  {entry.waistCm !== null || entry.note ? (
                    <Text style={[styles.historyMeta, { color: colors.textSecondary }]}>
                      {[
                        entry.waistCm !== null
                          ? t.progress.waist(formatNumber(entry.waistCm, 1))
                          : null,
                        entry.note,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.historyWeight, { color: colors.text }]}>
                  {formatKg(entry.weightKg)}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={22}
                  color={colors.textSecondary}
                />
              </Pressable>
            ))
          )}
          {history.length > historyLimit ? (
            <Button
              label={t.progress.showMore}
              variant="ghost"
              onPress={() => setHistoryLimit((n) => n + HISTORY_PAGE)}
              testID="history-more"
            />
          ) : null}
        </Card>
        <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>{t.disclaimer}</Text>
      </Screen>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { fontSize: fontSize.small, lineHeight: 20 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyDate: { fontSize: fontSize.body },
  historyMeta: { fontSize: fontSize.small },
  historyWeight: { fontSize: fontSize.body, fontWeight: '700' },
  disclaimer: { fontSize: fontSize.caption, textAlign: 'center', paddingHorizontal: spacing.two },
});
