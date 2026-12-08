import { StyleSheet, View } from 'react-native';

import { DataCard } from '@/features/data/data-card';
import { DevPanel } from '@/features/dev/dev-panel';
import { BmiCard } from '@/features/profile/bmi-card';
import {
  EnergyMethodPicker,
  MacroPresetPicker,
  MealsPreferences,
  ScannerPreferences,
} from '@/features/profile/preferences';
import { ProfileDataCard } from '@/features/profile/profile-data-card';
import { TargetsSummary } from '@/features/profile/targets-summary';
import { useProfileOverview } from '@/features/profile/use-profile';
import { RemindersCard } from '@/features/reminders/reminders-card';
import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Screen } from '@/ui/components/screen';
import { ToastHost } from '@/ui/toast';

/**
 * Perfil (§8.8): dados, IMC (OMS), metas recalculadas, método de energia e macros. Sem nenhuma
 * pesagem, os dados continuam visíveis e editáveis; IMC e metas aparecem depois do peso.
 */
export default function ProfileScreen() {
  const data = useProfileOverview();
  if (!data) return null;
  const { profile, ageYears, weightKg, targets } = data;
  return (
    <View style={styles.flex}>
      <Screen testID="profile-screen">
        <ProfileDataCard profile={profile} ageYears={ageYears} weightKg={weightKg} />
        {targets && weightKg !== null ? (
          <>
            <BmiCard targets={targets} />
            <TargetsSummary targets={targets} profile={profile} weightKg={weightKg} />
          </>
        ) : null}
        <EnergyMethodPicker profile={profile} />
        <MacroPresetPicker profile={profile} />
        <MealsPreferences profile={profile} />
        <ScannerPreferences profile={profile} />
        <RemindersCard snacksEnabled={profile.mealsConfig.snacksEnabled} />
        <DataCard />
        {__DEV__ ? <DevPanel /> : null}
        <Banner message={t.disclaimer} />
      </Screen>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
