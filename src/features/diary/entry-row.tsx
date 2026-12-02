import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import type { LogEntry } from '@/db/schema';
import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, spacing } from '@/ui/theme';

import { formatGramsShort, formatKcalValue, formatPortion } from './format';

/**
 * Item do diário (§8.3): nome, porção, kcal e mini P/C/G. Toque abre a edição; deslizar para a
 * esquerda mostra Editar e Excluir. Leitores de tela têm as mesmas ações (sem gesto).
 */
export function EntryRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: LogEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useTheme();
  const swipeable = useRef<SwipeableMethods>(null);
  const n = entry.nutrients;
  const portion = formatPortion(entry);
  const kcal = formatKcalValue(n.energy_kcal);
  const run = (action: () => void) => () => {
    swipeable.current?.close();
    action();
  };
  return (
    <ReanimatedSwipeable
      ref={swipeable}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={() => (
        <View style={styles.actions}>
          <Pressable
            onPress={run(onEdit)}
            accessibilityRole="button"
            accessibilityLabel={t.diary.edit}
            style={[styles.action, { backgroundColor: colors.surfaceAlt }]}>
            <MaterialCommunityIcons name="pencil" size={20} color={colors.text} />
            <Text style={[styles.actionLabel, { color: colors.text }]}>{t.diary.edit}</Text>
          </Pressable>
          <Pressable
            onPress={run(onDelete)}
            accessibilityRole="button"
            accessibilityLabel={t.diary.delete}
            style={[styles.action, { backgroundColor: colors.danger }]}
            testID={`entry-delete-${entry.id}`}>
            <MaterialCommunityIcons name="delete" size={20} color={colors.onDanger} />
            <Text style={[styles.actionLabel, { color: colors.onDanger }]}>{t.diary.delete}</Text>
          </Pressable>
        </View>
      )}>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={t.diary.itemA11y(entry.name, portion, kcal)}
        accessibilityHint={t.diary.itemHint}
        accessibilityActions={[
          { name: 'edit', label: t.diary.edit },
          { name: 'delete', label: t.diary.delete },
        ]}
        onAccessibilityAction={(e) =>
          e.nativeEvent.actionName === 'delete' ? onDelete() : onEdit()
        }
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
        ]}
        testID={`entry-${entry.id}`}>
        <View style={styles.main}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {entry.name}
          </Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {`${portion} · ${t.diary.macrosMini(
              formatGramsShort(n.protein_g),
              formatGramsShort(n.carbs_g),
              formatGramsShort(n.fat_g),
            )}`}
          </Text>
        </View>
        <Text style={[styles.kcal, { color: colors.text }]}>{kcal}</Text>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget + 4,
    paddingVertical: spacing.one,
  },
  main: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.body },
  meta: { fontSize: fontSize.caption },
  kcal: { fontSize: fontSize.body, fontWeight: '600' },
  actions: { flexDirection: 'row' },
  action: {
    width: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  actionLabel: { fontSize: fontSize.caption, fontWeight: '600' },
});
