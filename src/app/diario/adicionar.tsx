import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { addDays } from '@/core/age';
import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { copyDay } from '@/features/diary/actions';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { formatDayLabel } from '@/i18n/format';
import { t } from '@/i18n';
import { ActionRow } from '@/ui/components/action-row';
import { Screen } from '@/ui/components/screen';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize } from '@/ui/theme';
import { useToast } from '@/ui/toast';

/** "+ Adicionar" (§8.3): Buscar · Rápido · Copiar de ontem · Refeições salvas · Copiar refeição · Foto (IA) · Descrever · Código. */
export default function AddToDiaryScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const profile = useProfile();
  const { date, meal } = useDiaryTarget(profile?.mealsConfig);
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const params = { date, meal };
  const o = t.diary.options;
  const h = t.diary.optionHints;

  const copyYesterday = once(() => {
    const copied = mutate(db, (d) => copyDay(d, addDays(date, -1), date));
    showToast(copied > 0 ? t.diary.copied(copied) : t.diary.nothingToCopy);
    router.back();
  });

  return (
    <Screen testID="add-screen">
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {`${t.diary.meals[meal]} · ${formatDayLabel(date, today)}`}
      </Text>
      <ActionRow
        icon="magnify"
        title={o.search}
        description={h.search}
        onPress={() => router.replace({ pathname: '/diario/buscar', params })}
        testID="add-search"
      />
      <ActionRow
        icon="lightning-bolt-outline"
        title={o.quick}
        description={h.quick}
        onPress={() => router.replace({ pathname: '/diario/rapido', params })}
        testID="add-quick"
      />
      <ActionRow
        icon="content-copy"
        title={o.copyYesterday}
        description={h.copyYesterday}
        onPress={copyYesterday}
        testID="add-copy-yesterday"
      />
      <ActionRow
        icon="bookmark-outline"
        title={o.savedMeals}
        description={h.savedMeals}
        onPress={() => router.replace({ pathname: '/diario/refeicoes', params })}
        testID="add-saved-meals"
      />
      <ActionRow
        icon="calendar-arrow-right"
        title={o.copyMeal}
        description={h.copyMeal}
        onPress={() => router.replace({ pathname: '/diario/copiar', params })}
        testID="add-copy-meal"
      />
      <ActionRow
        icon="camera-outline"
        title={o.photo}
        description={h.photo}
        onPress={() => router.replace({ pathname: '/scanner', params })}
        testID="add-photo"
      />
      <ActionRow
        icon="text-box-outline"
        title={o.describe}
        description={h.describe}
        onPress={() => router.replace({ pathname: '/scanner/descrever', params })}
        testID="add-describe"
      />
      <ActionRow
        icon="barcode-scan"
        title={o.barcode}
        description={h.barcode}
        onPress={() =>
          router.replace({ pathname: '/scanner', params: { ...params, tab: 'barcode' } })
        }
        testID="add-barcode"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: fontSize.body },
});
