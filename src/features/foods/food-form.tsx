import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { checkDeclaredEnergy } from '@/core/label';
import { formatNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

import {
  FORM_NUTRIENTS,
  MAX_NAME_LENGTH,
  REQUIRED_NUTRIENTS,
  validateDraft,
  type DraftErrors,
  type FoodDraft,
  type FormNutrient,
  type ValidDraft,
} from './food-draft';

/**
 * Conferência ao vivo das calorias (§7.5): aparece quando kcal, proteína, carboidrato e gordura
 * estão preenchidos e não batem. Acompanha as correções da pessoa.
 */
function energyWarning(values: FoodDraft['values']): string | null {
  const read = (code: FormNutrient) => parseDecimal(values[code]);
  const energy_kcal = read('energy_kcal');
  const protein_g = read('protein_g');
  const carbs_g = read('carbs_g');
  const fat_g = read('fat_g');
  if (energy_kcal === null || protein_g === null || carbs_g === null || fat_g === null) {
    return null;
  }
  const check = checkDeclaredEnergy({ energy_kcal, protein_g, carbs_g, fat_g });
  return check.ok
    ? null
    : t.barcode.energyMismatch(
        formatNumber(check.declaredKcal, 0),
        formatNumber(check.computedKcal, 0),
      );
}

/**
 * Formulário de alimento: nome, marca, base, porção e a tabela nutricional por 100 g/mL.
 * `required`: valores que não podem ficar vazios (na correção, só os que o alimento já tinha).
 */
export function FoodForm({
  initial,
  submitLabel,
  onSubmit,
  header,
  required = REQUIRED_NUTRIENTS,
}: {
  initial: FoodDraft;
  submitLabel: string;
  onSubmit: (draft: ValidDraft) => void;
  header?: ReactNode;
  required?: readonly FormNutrient[];
}) {
  const colors = useTheme();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const unit = draft.basis === 'ml' ? 'mL' : 'g';
  const extraCount = Object.keys(draft.extra).length;
  const warning = energyWarning(draft.values);

  const setField = (field: 'name' | 'brand' | 'servingLabel' | 'servingAmount') => (text: string) =>
    setDraft((d) => ({ ...d, [field]: text }));
  const setValue = (code: FormNutrient) => (text: string) =>
    setDraft((d) => ({ ...d, values: { ...d.values, [code]: text } }));

  const submit = () => {
    const result = validateDraft(draft, required);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSubmit(result.value);
  };

  return (
    <Screen
      testID="food-form"
      footer={<Button label={submitLabel} onPress={submit} testID="food-form-save" />}>
      {header}
      <TextField
        label={t.foodForm.name}
        value={draft.name}
        onChangeText={setField('name')}
        maxLength={MAX_NAME_LENGTH}
        error={errors.name}
        testID="food-form-name"
      />
      <TextField
        label={t.foodForm.brand}
        value={draft.brand}
        onChangeText={setField('brand')}
        maxLength={MAX_NAME_LENGTH}
        testID="food-form-brand"
      />
      {draft.barcode ? (
        <Text style={[styles.hint, { color: colors.textSecondary }]} testID="food-form-barcode">
          {t.foodForm.barcode(draft.barcode)}
        </Text>
      ) : null}

      <Card title={t.foodForm.nutritionTitle(t.foodForm.basisOptions[draft.basis])}>
        <View style={styles.basis}>
          <Text style={[styles.label, { color: colors.text }]}>{t.foodForm.basis}</Text>
          <SegmentedControl
            options={[
              { key: 'g', label: t.foodForm.basisOptions.g },
              { key: 'ml', label: t.foodForm.basisOptions.ml },
            ]}
            value={draft.basis}
            onChange={(basis) => setDraft((d) => ({ ...d, basis }))}
            accessibilityLabel={t.foodForm.basis}
            testID="food-form-basis"
          />
        </View>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t.foodForm.optionalHint}
        </Text>
        {FORM_NUTRIENTS.map((code) => (
          <TextField
            key={code}
            label={t.foodForm.fields[code]}
            value={draft.values[code]}
            onChangeText={setValue(code)}
            keyboardType="decimal-pad"
            error={errors[code]}
            testID={`food-form-${code}`}
          />
        ))}
        {warning ? <Banner message={warning} tone="warning" testID="food-form-energy" /> : null}
        {extraCount > 0 ? (
          <Text style={[styles.hint, { color: colors.textSecondary }]} testID="food-form-extra">
            {t.foodForm.otherNutrients(extraCount)}
          </Text>
        ) : null}
      </Card>

      <Card title={t.foodForm.servingTitle}>
        <TextField
          label={t.foodForm.servingLabel}
          value={draft.servingLabel}
          onChangeText={setField('servingLabel')}
          placeholder={t.foodForm.servingLabelPlaceholder}
          error={errors.servingLabel}
          testID="food-form-serving-label"
        />
        <TextField
          label={t.foodForm.servingAmount(unit)}
          value={draft.servingAmount}
          onChangeText={setField('servingAmount')}
          keyboardType="decimal-pad"
          suffix={unit}
          error={errors.servingAmount}
          testID="food-form-serving-amount"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  basis: { gap: spacing.one },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  hint: { fontSize: fontSize.small },
});
