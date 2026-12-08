import { useEffect, useLayoutEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';
import { Card } from '@/ui/components/card';
import { Chip } from '@/ui/components/chip';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';
import { THEME_PREFERENCES, useThemePreference, type ThemePreference } from '@/ui/theme-preference';

const SETTING_KEY = 'theme';

export function getThemePreference(db: AppDb): ThemePreference {
  const saved = getSetting<string>(db, SETTING_KEY);
  return THEME_PREFERENCES.find((p) => p === saved) ?? 'system';
}

export function saveThemePreference(db: AppDb, preference: ThemePreference): void {
  setSetting(db, SETTING_KEY, preference);
}

/** Antes da pintura no cliente (sem piscar o tema do sistema); no servidor, efeito comum. */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Leva a preferência gravada para o store do tema (também depois de restaurar ou apagar). */
export function ThemeSync() {
  const preference = useDbQuery((d) => getThemePreference(d));
  useIsomorphicLayoutEffect(() => {
    useThemePreference.setState({ preference });
  }, [preference]);
  return null;
}

/** Aparência (§8.8): tema claro, escuro ou o do sistema. */
export function AppearanceCard() {
  const db = useDb();
  const colors = useTheme();
  const preference = useDbQuery((d) => getThemePreference(d));
  const a = t.appearance;
  return (
    <Card title={a.title} testID="appearance-card">
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={a.title}>
        {THEME_PREFERENCES.map((p) => (
          <Chip
            key={p}
            label={a.options[p]}
            selected={preference === p}
            onPress={() => mutate(db, (d) => saveThemePreference(d, p))}
            testID={`theme-${p}`}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{a.hint}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  hint: { fontSize: fontSize.small },
});
