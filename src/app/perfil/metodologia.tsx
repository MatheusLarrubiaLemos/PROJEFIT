import { StyleSheet, Text } from 'react-native';

import {
  ADAPTIVE_MAX_DAYS,
  ADAPTIVE_MAX_DEVIATION,
  ADAPTIVE_MIN_DAYS,
  ADAPTIVE_MIN_WEIGHINGS,
} from '@/core/adaptive-tdee';
import { bmi } from '@/core/bmi';
import { KCAL_PER_GRAM } from '@/core/units';
import {
  AMDR,
  CALORIE_FLOOR_KCAL,
  KCAL_PER_KG,
  MAX_DAILY_DEFICIT_KCAL,
  MAX_WEEKLY_RATE_FRACTION,
  PROTEIN_FLOOR_G_PER_KG,
  PROTEIN_FLOOR_MAX_BMI,
  WHO_FIBER_G,
} from '@/core/targets';
import { TREND_ALPHA_PER_DAY } from '@/core/weight-trend';
import { energyFormulaLines } from '@/features/profile/formula-lines';
import { useProfileOverview } from '@/features/profile/use-profile';
import { formatGrams, formatKcal, formatNumber, formatPct } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

/**
 * Fontes e metodologia (§8.8, PLANO "ciência transparente"): as contas das metas com os números
 * da pessoa, as proteções do app e as referências. Só mostra; os valores vêm de `src/core`.
 */
const amdrRange = (r: { min: number; max: number }) => `${r.min}–${r.max}%`;

export default function MethodologyScreen() {
  const colors = useTheme();
  const data = useProfileOverview();
  if (!data) return null;
  const { profile, weightKg, targets } = data;
  const m = t.methodology;
  const line = (text: string, testID?: string) => (
    <Text key={text} style={[styles.line, { color: colors.text }]} testID={testID}>
      {text}
    </Text>
  );
  const note = (text: string) => (
    <Text key={text} style={[styles.note, { color: colors.textSecondary }]}>
      {text}
    </Text>
  );

  const macroRows = targets
    ? (
        [
          ['protein', targets.macros.split.proteinPct, targets.macros.proteinG],
          ['carbs', targets.macros.split.carbsPct, targets.macros.carbsG],
          ['fat', targets.macros.split.fatPct, targets.macros.fatG],
        ] as const
      ).map(([macro, pct, grams]) =>
        m.macroLine(
          t.macros[macro],
          formatKcal(targets.calories.kcal),
          formatNumber(pct, 0),
          String(KCAL_PER_GRAM[macro]),
          formatNumber(grams, 0),
        ),
      )
    : [];

  return (
    <Screen testID="methodology-screen">
      {note(m.intro)}
      {targets && weightKg !== null ? (
        <>
          <Card title={m.bmiTitle} testID="methodology-bmi">
            {line(
              m.bmiFormula(
                formatNumber(weightKg, 1),
                formatNumber(profile.heightCm / 100, 2),
                formatNumber(bmi(weightKg, profile.heightCm), 1),
                t.bmiClasses[targets.bmi.cls.cls],
              ),
              'methodology-bmi-formula',
            )}
            {note(m.bmiNote)}
          </Card>
          <Card title={m.energyTitle} testID="methodology-energy">
            {line(m.method(t.targets.methods[targets.maintenance.source]))}
            {targets.maintenance.source === 'override'
              ? line(m.override(formatKcal(targets.maintenance.kcal)))
              : null}
            {energyFormulaLines(targets, profile, weightKg).map((text) =>
              text === t.targets.formulaNote ? null : line(text),
            )}
            {line(m.target(formatKcal(targets.calories.kcal)), 'methodology-target')}
            {note(m.kcalNote(formatKcal(KCAL_PER_KG)))}
          </Card>
          <Card title={m.macrosTitle} testID="methodology-macros">
            {macroRows.map((text) => line(text))}
            {targets.macros.proteinFloorApplied
              ? note(
                  m.proteinFloor(
                    formatNumber(PROTEIN_FLOOR_G_PER_KG, 1),
                    String(PROTEIN_FLOOR_MAX_BMI),
                    formatGrams(targets.macros.proteinG),
                  ),
                )
              : null}
            {note(
              m.macrosNote(
                amdrRange(AMDR.protein),
                amdrRange(AMDR.carbs),
                amdrRange(AMDR.fat),
                String(KCAL_PER_GRAM.alcohol),
              ),
            )}
          </Card>
          <Card title={m.othersTitle}>
            {line(m.fiber(formatGrams(targets.fiberG), formatGrams(WHO_FIBER_G)))}
            {line(
              m.limits(
                formatGrams(targets.limits.satFatMaxG),
                formatGrams(targets.limits.freeSugarsMaxG),
                `${formatNumber(targets.limits.sodiumMaxMg, 0)} mg`,
              ),
            )}
            {note(m.micros)}
          </Card>
        </>
      ) : (
        <Banner message={m.noWeight} testID="methodology-no-weight" />
      )}
      <Card title={m.trendTitle}>{note(m.trend(formatNumber(TREND_ALPHA_PER_DAY, 1)))}</Card>
      <Card title={m.adaptiveTitle}>
        {note(
          m.adaptive(
            ADAPTIVE_MIN_DAYS,
            ADAPTIVE_MAX_DAYS,
            ADAPTIVE_MIN_WEIGHINGS,
            formatPct(ADAPTIVE_MAX_DEVIATION * 100),
          ),
        )}
      </Card>
      <Card title={m.safetyTitle}>
        {note(
          m.safety(
            formatKcal(CALORIE_FLOOR_KCAL.male),
            formatKcal(CALORIE_FLOOR_KCAL.female),
            formatKcal(MAX_DAILY_DEFICIT_KCAL),
            formatPct(MAX_WEEKLY_RATE_FRACTION * 100),
          ),
        )}
      </Card>
      <Card title={m.referencesTitle} testID="methodology-references">
        {m.references.map((text) => note(`• ${text}`))}
      </Card>
      <Card title={m.databasesTitle}>{m.databases.map((text) => note(`• ${text}`))}</Card>
      <Banner message={t.disclaimer} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: fontSize.body, lineHeight: 24 },
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
