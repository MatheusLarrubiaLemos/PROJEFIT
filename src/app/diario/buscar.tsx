import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useDbQuery } from '@/db/live';
import { listFavoriteFoods, listFoods, listRecentFoods } from '@/db/repositories/foods';
import type { FoodRow } from '@/db/schema';
import { useDiaryTarget } from '@/features/diary/params';
import { buildFoodIndex, searchFoods } from '@/features/foods/food-search';
import { useProfile } from '@/features/profile/use-profile';
import { RECIPE_PICK, SCAN_PICK } from '@/features/scanner/pick';
import { useRecipeDraft } from '@/features/recipes/draft';
import { useScanSession } from '@/features/scanner/session';
import { newId } from '@/db/ids';
import { recipeFoodId } from '@/db/repositories/recipes';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

type SearchTab = 'all' | 'recent' | 'favorites' | 'mine';

/** Alimentos criados pela pessoa (aba "Meus"). */
const MY_SOURCES: readonly FoodRow['source'][] = ['custom', 'label', 'recipe'];

const DEBOUNCE_MS = 250;
const MIN_QUERY = 2;

/** Filtra uma lista curta (recentes/favoritos) pela mesma busca da §6.6. */
function narrow(foods: FoodRow[], query: string): FoodRow[] {
  return query.length >= MIN_QUERY ? searchFoods(buildFoodIndex(foods), query, 50) : foods;
}

/**
 * Buscar (§8.5): busca com atraso enquanto digita; abas Todos · Recentes · Favoritos · Meus.
 * Com `pick=scan`, o alimento tocado entra na revisão do scanner (§7.7 "+ adicionar item");
 * com `pick=recipe`, vira ingrediente da receita em edição.
 */
export default function SearchFoodScreen() {
  const colors = useTheme();
  const profile = useProfile();
  const { date, meal } = useDiaryTarget(profile?.mealsConfig);
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const pickForScan = pick === SCAN_PICK;
  const pickForRecipe = pick === RECIPE_PICK;
  const editingRecipe = useRecipeDraft((d) => d.id);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const index = useDbQuery((db) => buildFoodIndex(listFoods(db)));
  const recent = useDbQuery((db) => listRecentFoods(db));
  const favorites = useDbQuery((db) => listFavoriteFoods(db));
  const mine = useDbQuery((db) => listFoods(db).filter((f) => MY_SOURCES.includes(f.source)));
  // A receita não entra nela mesma.
  const selfId = pickForRecipe && editingRecipe ? recipeFoodId(editingRecipe) : null;
  const results = (
    tab === 'all'
      ? debounced.length >= MIN_QUERY
        ? searchFoods(index, debounced, 50)
        : []
      : narrow(tab === 'recent' ? recent : tab === 'favorites' ? favorites : mine, debounced)
  ).filter((f) => f.id !== selfId);
  const empty =
    tab === 'all'
      ? debounced.length >= MIN_QUERY
        ? t.diary.noResults
        : t.diary.typeToSearch
      : debounced.length >= MIN_QUERY
        ? t.diary.noResults
        : tab === 'recent'
          ? t.diary.emptyRecent
          : tab === 'favorites'
            ? t.diary.emptyFavorites
            : t.diary.emptyMine;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]} testID="search-screen">
      <View style={styles.header}>
        <TextField
          label={t.diary.searchLabel}
          value={query}
          onChangeText={setQuery}
          placeholder={t.diary.searchPlaceholder}
          testID="search-input"
        />
        <SegmentedControl
          options={[
            { key: 'all', label: t.diary.searchTabs.all },
            { key: 'recent', label: t.diary.searchTabs.recent },
            { key: 'favorites', label: t.diary.searchTabs.favorites },
            { key: 'mine', label: t.diary.searchTabs.mine },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t.diary.searchTitle}
          testID="search-tabs"
        />
        {tab === 'mine' && !pickForScan && !pickForRecipe ? (
          <View style={styles.createRow}>
            <View style={styles.flex}>
              <Button
                label={t.diary.createFood}
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/diario/novo-alimento', params: { date, meal } })
                }
                testID="search-create-food"
              />
            </View>
            <View style={styles.flex}>
              <Button
                label={t.diary.createRecipe}
                variant="secondary"
                onPress={() => router.push({ pathname: '/diario/receita', params: { date, meal } })}
                testID="search-create-recipe"
              />
            </View>
          </View>
        ) : null}
      </View>
      <FlatList
        data={results}
        keyExtractor={(food) => food.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]} testID="search-empty">
            {empty}
          </Text>
        }
        renderItem={({ item }) => (
          <FoodResult
            food={item}
            onPress={() => {
              if (pickForScan) {
                useScanSession.getState().addFood(item, newId());
                router.back();
                return;
              }
              if (pickForRecipe) {
                useRecipeDraft.getState().addFood(item);
                router.back();
                return;
              }
              router.push({
                pathname: '/diario/alimento/[id]',
                params: { id: item.id, date, meal },
              });
            }}
          />
        )}
      />
    </View>
  );
}

function FoodResult({ food, onPress }: { food: FoodRow; onPress: () => void }) {
  const colors = useTheme();
  const kcal = food.per100.energy_kcal;
  const per100 =
    kcal !== undefined
      ? t.diary.per100(formatNumber(kcal, 0), food.basis === 'ml' ? 'mL' : 'g')
      : t.diary.unknownKcal;
  const source = t.diary.sources[food.source];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${food.name}${food.brand ? `, ${food.brand}` : ''}. ${source}. ${per100}`}
      style={({ pressed }) => [
        styles.result,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      testID={`food-${food.id}`}>
      <View style={styles.resultTexts}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {food.name}
        </Text>
        <View style={styles.metaRow}>
          <Text style={[styles.badge, { color: colors.text, backgroundColor: colors.surfaceAlt }]}>
            {source}
          </Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>{per100}</Text>
        </View>
      </View>
      {food.isFavorite ? (
        <MaterialCommunityIcons name="star" size={20} color={colors.primary} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: spacing.two, gap: spacing.two },
  createRow: { flexDirection: 'row', gap: spacing.one },
  list: { paddingHorizontal: spacing.two, paddingBottom: spacing.four, gap: spacing.one },
  empty: { fontSize: fontSize.body, textAlign: 'center', paddingVertical: spacing.three },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget + 12,
    padding: spacing.two,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  resultTexts: { flex: 1, gap: spacing.half },
  name: { fontSize: fontSize.body },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.one, flexWrap: 'wrap' },
  badge: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  meta: { fontSize: fontSize.small },
});
