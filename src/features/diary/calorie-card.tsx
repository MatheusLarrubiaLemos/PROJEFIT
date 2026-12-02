import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { calorieProgress } from '@/core/diary';
import { formatKcal, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { CalorieRing } from '@/ui/charts/calorie-ring';
import { Card } from '@/ui/components/card';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing, statusColors } from '@/ui/theme';

/** Calorias do dia (§8.3): anel consumido × meta e "restam X kcal" (ou "X acima da meta"). */
export function CalorieCard({
  consumedKcal,
  targetKcal,
}: {
  consumedKcal: number;
  targetKcal: number | null;
}) {
  const colors = useTheme();
  const progress = targetKcal !== null ? calorieProgress(consumedKcal, targetKcal) : null;
  const consumed = formatNumber(consumedKcal, 0);
  const over = progress !== null && progress.overKcal > 0;
  const status = progress
    ? over
      ? t.diary.over(formatKcal(progress.overKcal))
      : t.diary.remaining(formatKcal(progress.remainingKcal))
    : t.diary.noGoal;
  return (
    <Card title={t.diary.caloriesTitle} testID="calorie-card">
      <View style={styles.row}>
        <CalorieRing
          fraction={progress?.fraction ?? null}
          centerValue={consumed}
          centerLabel={t.diary.consumedLabel}
          accessibilityLabel={
            progress
              ? t.diary.ringA11y(formatKcal(consumedKcal), formatKcal(progress.targetKcal), status)
              : status
          }
        />
        <View style={styles.texts}>
          {progress ? (
            <>
              <Text style={[styles.goal, { color: colors.textSecondary }]} testID="calorie-goal">
                {t.diary.goalLine(formatKcal(progress.targetKcal))}
              </Text>
              <View style={styles.statusRow}>
                {over ? (
                  <MaterialCommunityIcons
                    name="alert-circle"
                    size={20}
                    color={statusColors.attention}
                  />
                ) : null}
                <Text style={[styles.status, { color: colors.text }]} testID="calorie-status">
                  {status}
                </Text>
              </View>
            </>
          ) : (
            <Text style={[styles.goal, { color: colors.textSecondary }]}>{status}</Text>
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.two, flexWrap: 'wrap' },
  texts: { flex: 1, minWidth: 140, gap: spacing.one },
  goal: { fontSize: fontSize.body },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.half },
  status: { fontSize: fontSize.title, fontWeight: '700', flexShrink: 1 },
});
