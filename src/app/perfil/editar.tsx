import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { todayIso } from '@/core/dates';
import { allowedWeeklyRates, clampWeeklyRate, RECOMMENDED_WEEKLY_RATE } from '@/core/targets';
import type { ActivityLevel } from '@/core/types';
import { useDb } from '@/db/db-context';
import type { SavedGoal } from '@/features/onboarding/schemas';
import {
  profileEditSchema,
  type ProfileEditResult,
  type ProfileEditValues,
} from '@/features/profile/edit-schema';
import { toWeeklyRate } from '@/features/profile/profile-input';
import { saveProfileEdit } from '@/features/profile/save-profile-edit';
import { useLatestWeight, useProfile } from '@/features/profile/use-profile';
import { formatInputNumber, formatKg, isoToBrDate, maskBrDate, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { ChoiceCard } from '@/ui/components/choice-card';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

const LEVELS: ActivityLevel[] = ['inactive', 'low_active', 'active', 'very_active'];

/**
 * Edição do perfil (§8.8) com react-hook-form + zod; as metas recalculam ao salvar. Os números
 * entram no campo com a escrita exata do valor gravado: salvar sem mexer não muda nada. Sem
 * pesagem, o campo de peso fica vazio e salvar registra a primeira.
 */
export default function EditProfileScreen() {
  const profile = useProfile();
  const weight = useLatestWeight();
  if (!profile) return null;
  return (
    <EditProfileForm
      saved={{ goal: profile.goal, targetWeightKg: profile.targetWeightKg }}
      defaults={{
        sex: profile.sex,
        birthDate: isoToBrDate(profile.birthDate),
        heightCm: formatInputNumber(profile.heightCm),
        weightKg: weight ? formatInputNumber(weight.weightKg) : '',
        activityLevel: profile.activityLevel,
        // Perfil de homem: sem resposta, para a pergunta aparecer em branco se o sexo mudar.
        pregnantOrLactating: profile.sex === 'female' ? profile.pregnantOrLactating : null,
        goal: profile.goal,
        targetWeightKg:
          profile.targetWeightKg !== null ? formatInputNumber(profile.targetWeightKg) : '',
        weeklyRateKg: toWeeklyRate(profile.weeklyRateKg),
      }}
    />
  );
}

function EditProfileForm({ defaults, saved }: { defaults: ProfileEditValues; saved: SavedGoal }) {
  const db = useDb();
  const colors = useTheme();
  const today = todayIso();
  const { control, handleSubmit, formState } = useForm<
    ProfileEditValues,
    unknown,
    ProfileEditResult
  >({
    defaultValues: defaults,
    resolver: zodResolver(profileEditSchema(today, saved)),
  });
  const sex = useWatch({ control, name: 'sex' });
  const goal = useWatch({ control, name: 'goal' });
  const weightText = useWatch({ control, name: 'weightKg' });
  const weightKg = parseDecimal(weightText);
  const validWeight = weightKg !== null && weightKg > 0 ? weightKg : null;
  const rates = validWeight !== null ? allowedWeeklyRates(validWeight) : [RECOMMENDED_WEEKLY_RATE];
  const errors = formState.errors;

  const onSubmit = handleSubmit((data) => {
    saveProfileEdit(db, data, today);
    router.back();
  });

  return (
    <Screen footer={<Button label={t.profile.save} onPress={onSubmit} testID="edit-save" />}>
      <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.personal.sexLabel}</Text>
      <Controller
        control={control}
        name="sex"
        render={({ field }) => (
          <View style={styles.group} accessibilityRole="radiogroup">
            <ChoiceCard
              title={t.sex.male}
              selected={field.value === 'male'}
              onPress={() => field.onChange('male')}
            />
            <ChoiceCard
              title={t.sex.female}
              selected={field.value === 'female'}
              onPress={() => field.onChange('female')}
            />
          </View>
        )}
      />
      <Controller
        control={control}
        name="birthDate"
        render={({ field }) => (
          <TextField
            label={t.onboarding.personal.birthLabel}
            value={field.value}
            onChangeText={(text) => field.onChange(maskBrDate(text))}
            onBlur={field.onBlur}
            keyboardType="number-pad"
            maxLength={10}
            error={errors.birthDate?.message}
            testID="edit-birth"
          />
        )}
      />
      <Controller
        control={control}
        name="heightCm"
        render={({ field }) => (
          <TextField
            label={t.onboarding.personal.heightLabel}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="decimal-pad"
            suffix="cm"
            error={errors.heightCm?.message}
            testID="edit-height"
          />
        )}
      />
      <Controller
        control={control}
        name="weightKg"
        render={({ field }) => (
          <TextField
            label={t.onboarding.personal.weightLabel}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="decimal-pad"
            suffix="kg"
            error={errors.weightKg?.message}
            testID="edit-weight"
          />
        )}
      />
      {sex === 'female' ? (
        <Controller
          control={control}
          name="pregnantOrLactating"
          render={({ field }) => (
            <View style={styles.group} accessibilityRole="radiogroup">
              <Text style={[styles.label, { color: colors.text }]}>
                {t.onboarding.pregnancy.question}
              </Text>
              <ChoiceCard
                title={t.onboarding.pregnancy.no}
                selected={field.value === false}
                onPress={() => field.onChange(false)}
                testID="edit-pregnant-no"
              />
              <ChoiceCard
                title={t.onboarding.pregnancy.yes}
                selected={field.value === true}
                onPress={() => field.onChange(true)}
                testID="edit-pregnant-yes"
              />
              {errors.pregnantOrLactating?.message ? (
                <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
                  {errors.pregnantOrLactating.message}
                </Text>
              ) : null}
            </View>
          )}
        />
      ) : null}
      <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.activity.title}</Text>
      <Controller
        control={control}
        name="activityLevel"
        render={({ field }) => (
          <View style={styles.group} accessibilityRole="radiogroup">
            {LEVELS.map((l) => (
              <ChoiceCard
                key={l}
                title={t.activityLevels[l].label}
                description={t.activityLevels[l].description}
                selected={field.value === l}
                onPress={() => field.onChange(l)}
              />
            ))}
          </View>
        )}
      />
      <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.goal.title}</Text>
      <Controller
        control={control}
        name="goal"
        render={({ field }) => (
          <View style={styles.group} accessibilityRole="radiogroup">
            <ChoiceCard
              title={t.onboarding.goal.lose}
              selected={field.value === 'lose'}
              onPress={() => field.onChange('lose')}
              testID="edit-goal-lose"
            />
            <ChoiceCard
              title={t.onboarding.goal.maintain}
              selected={field.value === 'maintain'}
              onPress={() => field.onChange('maintain')}
              testID="edit-goal-maintain"
            />
            {errors.goal?.message ? (
              <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
                {errors.goal.message}
              </Text>
            ) : null}
          </View>
        )}
      />
      {goal === 'lose' ? (
        <>
          <Controller
            control={control}
            name="targetWeightKg"
            render={({ field }) => (
              <TextField
                label={t.onboarding.goal.targetLabel}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                keyboardType="decimal-pad"
                suffix="kg"
                error={errors.targetWeightKg?.message}
                testID="edit-target"
              />
            )}
          />
          <Text style={[styles.label, { color: colors.text }]}>{t.onboarding.goal.rateTitle}</Text>
          <Controller
            control={control}
            name="weeklyRateKg"
            render={({ field }) => {
              // Marca o ritmo que vai valer (regra de 1%), mesmo se o gravado não couber mais.
              const effective =
                validWeight !== null ? clampWeeklyRate(field.value, validWeight) : field.value;
              return (
                <View style={styles.group} accessibilityRole="radiogroup">
                  {rates.map((rate) => (
                    <ChoiceCard
                      key={rate}
                      title={t.onboarding.goal.rateOption(formatKg(rate, 2))}
                      badge={
                        rate === RECOMMENDED_WEEKLY_RATE ? t.onboarding.goal.recommended : undefined
                      }
                      selected={effective === rate}
                      onPress={() => field.onChange(rate)}
                      testID={`edit-rate-${rate}`}
                    />
                  ))}
                </View>
              );
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.one },
  label: { fontSize: fontSize.body, fontWeight: '600', marginTop: spacing.one },
  error: { fontSize: fontSize.small },
});
