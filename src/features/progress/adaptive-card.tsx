import { StyleSheet, Text } from 'react-native';

import {
  ADAPTIVE_MAX_DAYS,
  ADAPTIVE_MIN_COMPLETE_SHARE,
  ADAPTIVE_MIN_DAYS,
  ADAPTIVE_MIN_WEIGHINGS,
  ADAPTIVE_MAX_DEVIATION,
} from '@/core/adaptive-tdee';
import type { IsoDate } from '@/core/types';
import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { updateProfile } from '@/db/repositories/profile';
import type { ProfileRow } from '@/db/schema';
import { formatKg, formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { hapticSuccess } from '@/ui/haptics';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

import { useAdaptiveTdee } from './adaptive';

const kcal = (v: number) => `${formatNumber(v, 0)} kcal`;

/**
 * Calibração do gasto (§5.7): só uma sugestão. Aceitar grava `maintenanceOverrideKcal`; "Voltar à
 * fórmula" apaga. As metas do app recalculam na hora.
 */
export function AdaptiveCard({
  profile,
  ageYears,
  weightKg,
  today,
}: {
  profile: ProfileRow;
  ageYears: number;
  weightKg: number;
  today: IsoDate;
}) {
  const db = useDb();
  const colors = useTheme();
  const { result, formulaKcal, overrideKcal } = useAdaptiveTdee(profile, ageYears, weightKg, today);
  const a = t.progress.adaptive;
  const setOverride = (value: number | null) => {
    mutate(db, (d) => updateProfile(d, { maintenanceOverrideKcal: value }));
    if (value !== null) hapticSuccess();
  };
  const note = (text: string, testID?: string) => (
    <Text style={[styles.note, { color: colors.textSecondary }]} testID={testID}>
      {text}
    </Text>
  );

  return (
    <Card title={a.title} testID="adaptive-card">
      {overrideKcal !== null
        ? note(a.inUse(kcal(overrideKcal), kcal(formulaKcal)), 'adaptive-in-use')
        : null}
      {result.status === 'insufficient' ? (
        <>
          {note(
            a.requirements(
              formatPct(ADAPTIVE_MIN_COMPLETE_SHARE * 100),
              String(ADAPTIVE_MIN_WEIGHINGS),
              ADAPTIVE_MIN_DAYS,
              ADAPTIVE_MAX_DAYS,
            ),
          )}
          {note(
            a.progress(result.window.days, result.window.completeDays, result.window.weighings),
            'adaptive-progress',
          )}
        </>
      ) : (
        <>
          <Text style={[styles.headline, { color: colors.text }]} testID="adaptive-suggestion">
            {a.suggestion(kcal(result.suggestedKcal))}
          </Text>
          {note(
            a.basis(
              kcal(result.meanIntakeKcal),
              result.window.completeDays,
              formatKg(result.trendChangeKg, 2),
              result.trendDays,
              kcal(formulaKcal),
            ),
          )}
          {result.clamped
            ? note(
                a.clamped(kcal(result.observedKcal), formatPct(ADAPTIVE_MAX_DEVIATION * 100)),
                'adaptive-clamped',
              )
            : null}
          {overrideKcal === result.suggestedKcal ? null : (
            <Button
              label={a.accept(kcal(result.suggestedKcal))}
              onPress={() => setOverride(result.suggestedKcal)}
              testID="adaptive-accept"
            />
          )}
        </>
      )}
      {overrideKcal !== null ? (
        <Button
          label={a.revert}
          variant="ghost"
          onPress={() => setOverride(null)}
          testID="adaptive-revert"
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: fontSize.body, fontWeight: '700' },
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
