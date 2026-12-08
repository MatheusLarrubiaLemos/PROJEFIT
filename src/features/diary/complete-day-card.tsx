import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import type { IsoDate } from '@/core/types';
import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { isDayComplete, setDayComplete } from '@/db/repositories/days';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { hapticSuccess } from '@/ui/haptics';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing, statusColors } from '@/ui/theme';

/**
 * "Marcar dia como completo" (§8.3): diz que tudo o que foi comido no dia está registrado. Os dias
 * completos calibram o gasto (§5.7). Só aparece com algo registrado, ou se o dia já foi marcado.
 */
export function CompleteDayCard({ date, hasItems }: { date: IsoDate; hasItems: boolean }) {
  const db = useDb();
  const colors = useTheme();
  const complete = useDbQuery((d) => isDayComplete(d, date), date);
  if (!complete && !hasItems) return null;
  const set = (value: boolean) => {
    mutate(db, (d) => setDayComplete(d, date, value));
    if (value) hapticSuccess();
  };
  return (
    <Card testID="complete-day-card">
      {complete ? (
        <>
          <View style={styles.row} accessible accessibilityLabel={t.diary.completeDay.doneA11y}>
            <MaterialCommunityIcons name="check-circle" size={22} color={statusColors.good} />
            <Text style={[styles.title, { color: colors.text }]}>{t.diary.completeDay.done}</Text>
          </View>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t.diary.completeDay.doneHint}
          </Text>
          <Button
            label={t.diary.completeDay.unmark}
            variant="ghost"
            onPress={() => set(false)}
            testID="complete-day-unmark"
          />
        </>
      ) : (
        <>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t.diary.completeDay.hint}
          </Text>
          <Button
            label={t.diary.completeDay.mark}
            variant="secondary"
            onPress={() => set(true)}
            testID="complete-day-mark"
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  title: { fontSize: fontSize.body, fontWeight: '700' },
  hint: { fontSize: fontSize.small, lineHeight: 20 },
});
