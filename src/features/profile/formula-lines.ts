/**
 * As contas do gasto e da meta com os números da pessoa ("Ver a fórmula" e "Fontes e
 * metodologia"). Só mostra: os valores vêm de `src/core` (a mesma equação que o motor usou).
 */
import type { DailyTargets } from '@/core/daily-targets';
import { eerEquation, mifflinBmr, MIFFLIN_ACTIVITY_FACTORS } from '@/core/energy';
import type { ProfileRow } from '@/db/schema';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';

export function energyFormulaLines(
  targets: DailyTargets,
  profile: Pick<ProfileRow, 'sex' | 'heightCm' | 'activityLevel'>,
  weightKg: number,
): string[] {
  const lines: string[] = [];
  if (targets.maintenance.source === 'eer2023') {
    // A mesma equação que o motor usou (faixa 14–18 para quem tem 18 anos).
    const { coefficients: k, teen } = eerEquation(
      profile.sex,
      targets.ageYears,
      profile.activityLevel,
    );
    lines.push(
      t.targets.formulaEer(
        formatNumber(k.a, 2),
        formatNumber(k.b, 2),
        formatNumber(k.c, 2),
        formatNumber(k.d, 2),
        String(targets.ageYears),
        formatNumber(profile.heightCm, 0),
        formatNumber(weightKg, 1),
        teen ? t.targets.formulaEerTeen : '',
        formatNumber(targets.maintenance.kcal, 2),
      ),
    );
  } else if (targets.maintenance.source === 'mifflin') {
    const bmr = mifflinBmr({
      sex: profile.sex,
      ageYears: targets.ageYears,
      heightCm: profile.heightCm,
      weightKg,
    });
    lines.push(
      t.targets.formulaMifflin(
        formatNumber(bmr, 2),
        formatNumber(MIFFLIN_ACTIVITY_FACTORS[profile.activityLevel], 3),
        formatNumber(targets.maintenance.kcal, 2),
      ),
    );
  }
  if (targets.goal.effective === 'lose') {
    lines.push(
      t.targets.formulaTarget(
        formatNumber(targets.maintenance.kcal, 2),
        formatNumber(targets.calories.plannedDeficitKcal, 0),
        formatNumber(targets.calories.kcal, 0),
      ),
    );
  }
  lines.push(t.targets.formulaNote);
  return lines;
}
