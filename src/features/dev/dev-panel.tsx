import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { todayIso } from '@/core/dates';
import { clearDevData, seedDevData } from '@/db/dev-data';
import { useDb } from '@/db/db-context';
import { listFoods } from '@/db/repositories/foods';
import { listLogBetween } from '@/db/repositories/log';
import { listWeights } from '@/db/repositories/weights';
import { mutate } from '@/db/live';
import { buildFoodIndex, searchFoods } from '@/features/foods/food-search';
import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

/** Menu de desenvolvimento (só em `__DEV__`): dados de exemplo e teste da busca. */
export function DevPanel() {
  const db = useDb();
  const colors = useTheme();
  const readCounts = () => ({
    foods: listFoods(db).length,
    weights: listWeights(db).length,
    logs: listLogBetween(db, '0000-01-01', '9999-12-31').length,
  });
  // Contagens em estado explícito (recalculadas após cada ação), sem dependências artificiais.
  const [counts, setCounts] = useState(readCounts);
  const [status, setStatus] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const index = useMemo(() => buildFoodIndex(listFoods(db)), [db]);
  const results = query.trim().length >= 2 ? searchFoods(index, query, 5) : [];

  // `mutate` avisa as telas reativas (o Perfil, logo acima, mostra o peso mais recente).
  const generate = () => {
    const data = mutate(db, (d) => seedDevData(d, todayIso()));
    setStatus(t.dev.generated(data.weights.length, data.logs.length));
    setCounts(readCounts());
  };
  const clear = () => {
    mutate(db, clearDevData);
    setStatus(t.dev.cleared);
    setCounts(readCounts());
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      testID="dev-panel">
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {t.dev.title}
      </Text>
      <Text style={{ color: colors.textSecondary }}>{t.dev.hint}</Text>
      <Text style={[styles.body, { color: colors.text }]} testID="dev-counts">
        {t.dev.counts(counts.foods, counts.weights, counts.logs)}
      </Text>
      <View style={styles.row}>
        <DevButton label={t.dev.generate} onPress={generate} primary />
        <DevButton label={t.dev.clear} onPress={clear} />
      </View>
      {status ? (
        <Text style={{ color: colors.textSecondary }} accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}
      <Text style={[styles.body, { color: colors.text }]}>{t.dev.searchLabel}</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t.dev.searchPlaceholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={t.dev.searchLabel}
        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
      />
      {query.trim().length >= 2 && results.length === 0 ? (
        <Text style={{ color: colors.textSecondary }}>{t.dev.noResults}</Text>
      ) : null}
      {results.map((food) => (
        <Text key={food.id} style={{ color: colors.text }} testID="dev-search-result">
          {t.dev.searchResult(food.name, food.per100.energy_kcal, food.source)}
        </Text>
      ))}
    </View>
  );
}

function DevButton({
  label,
  onPress,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? colors.primary : colors.surfaceAlt,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={{ color: primary ? colors.onPrimary : colors.text, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.one,
    padding: spacing.two,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  body: { fontSize: fontSize.body },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  button: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.two,
    borderRadius: radius.md,
    justifyContent: 'center',
  },
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.two,
    fontSize: fontSize.body,
  },
});
