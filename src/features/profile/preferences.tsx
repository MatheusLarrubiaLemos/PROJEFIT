import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { MACRO_PRESETS, validateMacroSplit } from '@/core/targets';
import type { EnergyMethod, MacroPreset, MacroSplit } from '@/core/types';
import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { updateProfile } from '@/db/repositories/profile';
import type { ProfileRow } from '@/db/schema';
import { formatInputNumber, formatNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { ChoiceCard } from '@/ui/components/choice-card';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

/** Método de cálculo do gasto (§8.8): EER 2023 (padrão) ou Mifflin-St Jeor. */
export function EnergyMethodPicker({ profile }: { profile: ProfileRow }) {
  const db = useDb();
  const choose = (energyMethod: EnergyMethod) =>
    mutate(db, (d) => updateProfile(d, { energyMethod }));
  return (
    <Card title={t.profile.energyTitle}>
      <View style={styles.group} accessibilityRole="radiogroup">
        <ChoiceCard
          title={t.targets.methods.eer2023}
          description={t.profile.energyEerDesc}
          selected={profile.energyMethod === 'eer2023'}
          onPress={() => choose('eer2023')}
          testID="method-eer2023"
        />
        <ChoiceCard
          title={t.targets.methods.mifflin}
          description={t.profile.energyMifflinDesc}
          selected={profile.energyMethod === 'mifflin'}
          onPress={() => choose('mifflin')}
          testID="method-mifflin"
        />
      </View>
    </Card>
  );
}

const PRESETS: Exclude<MacroPreset, 'custom'>[] = ['balanced', 'high_protein', 'high_carb'];

/** Distribuição de macros (§5.4): presets ou personalizada, com os avisos de AMDR/OMS. */
export function MacroPresetPicker({ profile }: { profile: ProfileRow }) {
  const db = useDb();
  const colors = useTheme();
  const initial = profile.customMacros ?? MACRO_PRESETS.balanced;
  const [custom, setCustom] = useState({
    protein: formatInputNumber(initial.proteinPct),
    carbs: formatInputNumber(initial.carbsPct),
    fat: formatInputNumber(initial.fatPct),
  });
  const [editingCustom, setEditingCustom] = useState(profile.macroPreset === 'custom');

  const split: MacroSplit | null = (() => {
    const p = parseDecimal(custom.protein);
    const c = parseDecimal(custom.carbs);
    const f = parseDecimal(custom.fat);
    return p === null || c === null || f === null
      ? null
      : { proteinPct: p, carbsPct: c, fatPct: f };
  })();
  const validation = split ? validateMacroSplit(split) : null;
  const sum = split ? split.proteinPct + split.carbsPct + split.fatPct : 0;

  const choosePreset = (macroPreset: Exclude<MacroPreset, 'custom'>) => {
    setEditingCustom(false);
    mutate(db, (d) => updateProfile(d, { macroPreset }));
  };
  const applyCustom = () => {
    if (!split || !validation?.valid) return;
    mutate(db, (d) => updateProfile(d, { macroPreset: 'custom', customMacros: split }));
  };

  return (
    <Card title={t.profile.macrosTitle}>
      <View style={styles.group} accessibilityRole="radiogroup">
        {PRESETS.map((preset) => (
          <ChoiceCard
            key={preset}
            title={t.macroPresets[preset]}
            description={t.profile.presetDesc(
              MACRO_PRESETS[preset].proteinPct,
              MACRO_PRESETS[preset].carbsPct,
              MACRO_PRESETS[preset].fatPct,
            )}
            selected={!editingCustom && profile.macroPreset === preset}
            onPress={() => choosePreset(preset)}
            testID={`preset-${preset}`}
          />
        ))}
        <ChoiceCard
          title={t.macroPresets.custom}
          selected={editingCustom}
          onPress={() => setEditingCustom(true)}
          testID="preset-custom"
        />
      </View>
      {editingCustom ? (
        <View style={styles.group}>
          <View style={styles.row}>
            {(
              [
                ['protein', t.profile.customProtein],
                ['carbs', t.profile.customCarbs],
                ['fat', t.profile.customFat],
              ] as const
            ).map(([key, label]) => (
              <View key={key} style={styles.flex}>
                <TextField
                  label={label}
                  value={custom[key]}
                  onChangeText={(text) => setCustom((c) => ({ ...c, [key]: text }))}
                  keyboardType="decimal-pad"
                  suffix="%"
                  testID={`custom-${key}`}
                />
              </View>
            ))}
          </View>
          {split && !validation?.valid ? (
            <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
              {t.profile.customSum(formatNumber(sum, 1))}
            </Text>
          ) : null}
          {validation?.warnings.map((w) => (
            <Banner key={w} tone="warning" message={t.macroWarnings[w]} />
          ))}
          <Button
            label={t.profile.applyCustom}
            onPress={applyCustom}
            disabled={!validation?.valid}
            testID="custom-apply"
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  row: { flexDirection: 'row', gap: spacing.one },
  flex: { flex: 1 },
  error: { fontSize: fontSize.small },
});

/** Refeições (§8.8): liga ou desliga a seção "Lanches". */
export function MealsPreferences({ profile }: { profile: ProfileRow }) {
  const db = useDb();
  const colors = useTheme();
  const enabled = profile.mealsConfig.snacksEnabled;
  return (
    <Card title={t.profile.mealsTitle} testID="meals-preferences">
      <View style={mealStyles.row}>
        <Text style={[mealStyles.label, { color: colors.text }]}>{t.profile.snacksToggle}</Text>
        <Switch
          value={enabled}
          onValueChange={(value) => {
            mutate(db, (d) =>
              updateProfile(d, { mealsConfig: { ...profile.mealsConfig, snacksEnabled: value } }),
            );
          }}
          accessibilityLabel={t.profile.snacksToggle}
          testID="snacks-switch"
        />
      </View>
      <Text style={[mealStyles.hint, { color: colors.textSecondary }]}>{t.profile.snacksHint}</Text>
    </Card>
  );
}

const mealStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.two,
  },
  label: { flex: 1, fontSize: fontSize.body },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
});

/** Scanner (§7.1): modo automático — salva direto e oferece "Desfazer / Revisar" por 6 s. */
export function ScannerPreferences({ profile }: { profile: ProfileRow }) {
  const db = useDb();
  const colors = useTheme();
  return (
    <Card title={t.scanner.settingsTitle} testID="scanner-preferences">
      <View style={mealStyles.row}>
        <Text style={[mealStyles.label, { color: colors.text }]}>{t.scanner.autoLogToggle}</Text>
        <Switch
          value={profile.autoLogScans}
          onValueChange={(value) => {
            mutate(db, (d) => updateProfile(d, { autoLogScans: value }));
          }}
          accessibilityLabel={t.scanner.autoLogToggle}
          testID="autolog-switch"
        />
      </View>
      <Text style={[mealStyles.hint, { color: colors.textSecondary }]}>
        {t.scanner.autoLogHint}
      </Text>
    </Card>
  );
}
