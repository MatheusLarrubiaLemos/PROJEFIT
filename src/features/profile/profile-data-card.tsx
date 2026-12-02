import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { ProfileRow } from '@/db/schema';
import { formatKg, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

/** "Seus dados" (§8.8) com o botão de edição (que também resolve a falta de pesagem). */
export function ProfileDataCard({
  profile,
  ageYears,
  weightKg,
}: {
  profile: ProfileRow;
  ageYears: number;
  /** `null` sem nenhuma pesagem. */
  weightKg: number | null;
}) {
  const colors = useTheme();
  const p = t.profile;
  const rows: [string, string][] = [
    [p.sexLabel, t.sex[profile.sex]],
    [p.ageLabel, p.age(ageYears)],
    [
      p.heightLabel,
      `${formatNumber(profile.heightCm, Number.isInteger(profile.heightCm) ? 0 : 1)} cm`,
    ],
    [p.weightLabel, weightKg !== null ? formatKg(weightKg) : p.none],
    [p.activityLabel, t.activityLevels[profile.activityLevel].label],
    [p.goalLabel, profile.goal === 'lose' ? t.onboarding.goal.lose : t.onboarding.goal.maintain],
    [p.targetLabel, profile.targetWeightKg !== null ? formatKg(profile.targetWeightKg) : p.none],
    [
      p.rateLabel,
      profile.goal === 'lose'
        ? t.onboarding.goal.rateOption(formatKg(profile.weeklyRateKg, 2))
        : p.none,
    ],
  ];
  return (
    <Card title={p.dataTitle} testID="profile-data">
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
        </View>
      ))}
      {weightKg === null ? (
        <Banner tone="warning" message={p.noWeight} testID="profile-no-weight" />
      ) : null}
      <Button
        label={p.edit}
        onPress={() => router.push('/perfil/editar')}
        variant="secondary"
        testID="profile-edit"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.two,
    paddingVertical: 2,
  },
  label: { fontSize: fontSize.body },
  value: { fontSize: fontSize.body, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
