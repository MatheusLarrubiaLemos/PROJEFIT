import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { DailyTargets } from '@/core/daily-targets';
import type { DriNutrient } from '@/core/dri';
import { eerEquation, mifflinBmr, MIFFLIN_ACTIVITY_FACTORS } from '@/core/energy';
import { NUTRIENTS } from '@/core/nutrients';
import { CALORIE_FLOOR_KCAL } from '@/core/targets';
import type { ProfileRow } from '@/db/schema';
import { formatGrams, formatKcal, formatKg, formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { MacroDonut } from '@/ui/charts/macro-donut';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, macroColors, spacing } from '@/ui/theme';

import { targetMacroSlices } from './macro-slices';

/** Micronutrientes em destaque no resumo (§8.2: "principais micros"). */
const KEY_MICROS: DriNutrient[] = [
  'calcium_mg',
  'iron_mg',
  'vit_d_ug',
  'vit_c_mg',
  'vit_a_rae_ug',
  'vit_b12_ug',
  'magnesium_mg',
  'zinc_mg',
];

function formatNutrient(code: DriNutrient, value: number): string {
  const info = NUTRIENTS[code];
  return `${formatNumber(value, info.decimals)} ${info.unit}`;
}

interface TargetsSummaryProps {
  targets: DailyTargets;
  profile: Pick<ProfileRow, 'sex' | 'heightCm' | 'activityLevel' | 'goal'>;
  weightKg: number;
}

/** Metas do dia (§5.3–§5.5) com a explicação das proteções e a fórmula usada. */
export function TargetsSummary({ targets, profile, weightKg }: TargetsSummaryProps) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const [showFormula, setShowFormula] = useState(false);
  const { calories, maintenance, macros, limits, goal } = targets;
  const slices = targetMacroSlices(macros, macroColors[scheme]);

  const notices: string[] = [];
  if (goal.targetReached) notices.push(t.targets.targetReached);
  else if (goal.requested === 'lose' && goal.availability.loseBlockedBy === 'pregnant_or_lactating')
    notices.push(t.targets.pregnant);
  else if (goal.requested === 'lose' && goal.availability.loseBlockedBy === 'underweight')
    notices.push(t.targets.underweight);
  if (calories.flags.rateLimited) notices.push(t.targets.rateLimited);
  if (calories.flags.deficitCapped) notices.push(t.targets.deficitCapped);
  if (calories.flags.floorApplied) {
    notices.push(t.targets.floorApplied(formatKcal(CALORIE_FLOOR_KCAL[profile.sex])));
  }

  const methodName = t.targets.methods[maintenance.source];
  const age = targets.ageYears;
  const formulaLines: string[] = [];
  if (maintenance.source === 'eer2023') {
    // A mesma equação que o motor usou (faixa 14–18 para quem tem 18 anos).
    const { coefficients: k, teen } = eerEquation(profile.sex, age, profile.activityLevel);
    formulaLines.push(
      t.targets.formulaEer(
        formatNumber(k.a, 2),
        formatNumber(k.b, 2),
        formatNumber(k.c, 2),
        formatNumber(k.d, 2),
        String(age),
        formatNumber(profile.heightCm, 0),
        formatNumber(weightKg, 1),
        teen ? t.targets.formulaEerTeen : '',
        formatNumber(maintenance.kcal, 2),
      ),
    );
  } else if (maintenance.source === 'mifflin') {
    const bmr = mifflinBmr({
      sex: profile.sex,
      ageYears: age,
      heightCm: profile.heightCm,
      weightKg,
    });
    formulaLines.push(
      t.targets.formulaMifflin(
        formatNumber(bmr, 2),
        formatNumber(MIFFLIN_ACTIVITY_FACTORS[profile.activityLevel], 3),
        formatNumber(maintenance.kcal, 2),
      ),
    );
  }
  if (goal.effective === 'lose') {
    formulaLines.push(
      t.targets.formulaTarget(
        formatNumber(maintenance.kcal, 2),
        formatNumber(calories.plannedDeficitKcal, 0),
        formatNumber(calories.kcal, 0),
      ),
    );
  }
  formulaLines.push(t.targets.formulaNote);

  return (
    <View style={styles.stack}>
      <Card title={t.targets.title} testID="targets-card">
        <View style={styles.headline}>
          <Text style={[styles.kcal, { color: colors.text }]} testID="targets-kcal">
            {formatNumber(calories.kcal, 0)}
          </Text>
          <Text style={[styles.unit, { color: colors.textSecondary }]}>{t.targets.kcalPerDay}</Text>
        </View>
        {goal.effective === 'maintain' && !goal.targetReached ? (
          <Text style={[styles.body, { color: colors.text }]}>{t.targets.maintenanceOnly}</Text>
        ) : null}
        {notices.map((n) => (
          <Banner key={n} message={n} />
        ))}
        <Text style={[styles.body, { color: colors.text }]}>
          {t.targets.maintenance(formatKcal(maintenance.kcal))}
        </Text>
        {goal.effective === 'lose' ? (
          <Text style={[styles.body, { color: colors.text }]} testID="targets-weekly-loss">
            {t.targets.weeklyLoss(formatKg(calories.effectiveWeeklyLossKg, 2))}
          </Text>
        ) : null}
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t.targets.method(methodName)}
        </Text>
        <Button
          label={showFormula ? t.targets.hideFormula : t.targets.showFormula}
          onPress={() => setShowFormula((v) => !v)}
          variant="ghost"
        />
        {showFormula
          ? formulaLines.map((line) => (
              <Text key={line} style={[styles.note, { color: colors.textSecondary }]}>
                {line}
              </Text>
            ))
          : null}
      </Card>

      <Card title={t.targets.macrosTitle} testID="macros-card">
        <MacroDonut
          slices={slices}
          centerValue={formatNumber(calories.kcal, 0)}
          centerLabel="kcal"
          accessibilityLabel={t.targets.macrosA11y(
            formatNumber(macros.split.proteinPct, 0),
            formatNumber(macros.split.carbsPct, 0),
            formatNumber(macros.split.fatPct, 0),
          )}
          testID="target-donut"
        />
        {macros.proteinFloorApplied ? (
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t.targets.proteinFloor}
          </Text>
        ) : null}
      </Card>

      <Card title={t.targets.limitsTitle} testID="limits-card">
        {[
          t.targets.fiber(formatGrams(targets.fiberG)),
          t.targets.satFat(formatGrams(limits.satFatMaxG, 1)),
          t.targets.freeSugars(
            formatGrams(limits.freeSugarsMaxG, 1),
            formatGrams(limits.freeSugarsIdealG, 1),
          ),
          t.targets.trans(formatGrams(limits.transFatMaxG, 2)),
          t.targets.sodium(`${formatNumber(limits.sodiumMaxMg, 0)} mg`),
          t.targets.potassium(`${formatNumber(targets.potassiumMg, 0)} mg`),
          t.targets.water(`${formatNumber(targets.waterMl, 0)} mL`),
        ].map((line) => (
          <Text key={line} style={[styles.body, { color: colors.text }]}>
            {line}
          </Text>
        ))}
      </Card>

      <Card title={t.targets.microsTitle} testID="micros-card">
        {KEY_MICROS.map((code) => {
          const dri = targets.micros.find((m) => m.code === code);
          if (!dri) return null;
          return (
            <Text key={code} style={[styles.body, { color: colors.text }]}>
              {t.targets.micro(t.nutrients[code], formatNutrient(code, dri.value), dri.kind)}
            </Text>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.two },
  headline: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.one },
  kcal: { fontSize: 40, fontWeight: '700' },
  unit: { fontSize: fontSize.body },
  body: { fontSize: fontSize.body, lineHeight: 22 },
  note: { fontSize: fontSize.small, lineHeight: 20 },
});
