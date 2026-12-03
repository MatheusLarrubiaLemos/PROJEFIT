import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

import type { FoodChoice, Unit } from '../review';

/** "Trocar alimento" (§7.7): o casado e as alternativas, com kcal por 100 g/mL e a fonte. */
export function FoodChoiceModal({
  visible,
  itemLabel,
  unit,
  options,
  selectedId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  itemLabel: string;
  unit: Unit;
  options: readonly FoodChoice[];
  selectedId: string;
  onSelect: (foodId: string) => void;
  onClose: () => void;
}) {
  const colors = useTheme();
  const basis = unit === 'ml' ? 'mL' : 'g';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t.scanner.changeTitle}
          </Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {`${itemLabel}. ${t.scanner.changeHint}`}
          </Text>
          <ScrollView contentContainerStyle={styles.list} accessibilityRole="radiogroup">
            {options.map((option) => {
              const selected = option.foodId === selectedId;
              const kcal = option.per100.energy_kcal;
              const per100 =
                kcal === undefined
                  ? t.diary.unknownKcal
                  : t.diary.per100(formatNumber(kcal, 0), basis);
              const source = t.diary.sources[option.source];
              return (
                <Pressable
                  key={option.foodId}
                  onPress={() => {
                    onClose();
                    onSelect(option.foodId);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${option.name}. ${source}. ${per100}`}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  testID={`choice-${option.foodId}`}>
                  <View style={styles.optionTexts}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                      {option.name}
                    </Text>
                    <View style={styles.meta}>
                      <Text
                        style={[
                          styles.badge,
                          { color: colors.text, backgroundColor: colors.surfaceAlt },
                        ]}>
                        {source}
                      </Text>
                      <Text style={[styles.per100, { color: colors.textSecondary }]}>{per100}</Text>
                    </View>
                  </View>
                  {selected ? (
                    <View style={styles.selected}>
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color={colors.primary}
                      />
                      <Text style={[styles.selectedLabel, { color: colors.text }]}>
                        {t.scanner.selected}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <Button label={t.common.close} variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.two,
  },
  sheet: { borderRadius: radius.card, padding: spacing.two, gap: spacing.one, maxHeight: '85%' },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  hint: { fontSize: fontSize.small },
  list: { gap: spacing.one, paddingVertical: spacing.one },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget + 12,
    padding: spacing.two,
    borderRadius: radius.md,
  },
  optionTexts: { flex: 1, gap: spacing.half },
  name: { fontSize: fontSize.body },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.one, flexWrap: 'wrap' },
  badge: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  per100: { fontSize: fontSize.small },
  selected: { alignItems: 'center', gap: 2 },
  selectedLabel: { fontSize: fontSize.caption },
});
