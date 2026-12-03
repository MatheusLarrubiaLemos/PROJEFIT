import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatGramsShort, formatKcalValue } from '@/features/diary/format';
import { formatInputNumber, parseDecimal } from '@/i18n/format';
import { t } from '@/i18n';
import { Chip } from '@/ui/components/chip';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing, statusColors } from '@/ui/theme';

import {
  activeMultiplier,
  AMOUNT_STEP,
  itemNutrients,
  MULTIPLIERS,
  type Confidence,
  type ReviewItem,
} from '../review';

import { FoodChoiceModal } from './food-choice-modal';

const CONFIDENCE_ICON = {
  alta: 'check-circle-outline',
  media: 'circle-half-full',
  baixa: 'alert-circle-outline',
} as const satisfies Record<Confidence, string>;

/** Um item da revisão (§7.7): alimento casado (toque troca), confiança, quantidade e kcal/macros. */
export function ReviewItemCard({
  item,
  onStep,
  onSetAmount,
  onMultiply,
  onSwap,
  onRemove,
}: {
  item: ReviewItem;
  onStep: (delta: number) => void;
  onSetAmount: (amount: number) => void;
  onMultiply: (factor: number) => void;
  onSwap: (foodId: string) => void;
  onRemove: () => void;
}) {
  const colors = useTheme();
  const [choosing, setChoosing] = useState(false);
  const nutrients = itemNutrients(item);
  const unit = item.unit === 'ml' ? 'mL' : 'g';
  const step = `${AMOUNT_STEP} ${unit}`;
  const active = activeMultiplier(item);
  const canSwap = item.options.length > 1;
  const source = t.diary.sources[item.choice.source];
  const matched = t.scanner.matched(source, item.choice.name);
  const macros = t.diary.macrosMini(
    formatGramsShort(nutrients.protein_g),
    formatGramsShort(nutrients.carbs_g),
    formatGramsShort(nutrients.fat_g),
  );
  const confidenceColor =
    item.confidence === 'alta'
      ? statusColors.good
      : item.confidence === 'baixa'
        ? statusColors.attention
        : colors.textSecondary;

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      testID={`review-item-${item.key}`}>
      <View style={styles.header}>
        <Text style={[styles.label, { color: colors.text }]} accessibilityRole="header">
          {item.label}
        </Text>
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={t.scanner.remove(item.label)}
          hitSlop={4}
          style={styles.iconButton}
          testID={`review-remove-${item.key}`}>
          <MaterialCommunityIcons name="trash-can-outline" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>

      <Pressable
        onPress={() => setChoosing(true)}
        disabled={!canSwap}
        accessibilityRole="button"
        accessibilityLabel={`${matched}. ${canSwap ? t.scanner.changeFood(item.label) : ''}`}
        style={({ pressed }) => [styles.match, { opacity: pressed ? 0.7 : 1 }]}
        testID={`review-match-${item.key}`}>
        <Text style={[styles.badge, { color: colors.text, backgroundColor: colors.surfaceAlt }]}>
          {source}
        </Text>
        <Text style={[styles.matchName, { color: colors.textSecondary }]} numberOfLines={2}>
          {item.choice.name}
        </Text>
        {canSwap ? (
          <MaterialCommunityIcons name="swap-horizontal" size={20} color={colors.primary} />
        ) : null}
      </Pressable>

      {item.confidence ? (
        <View style={styles.confidence}>
          <MaterialCommunityIcons
            name={CONFIDENCE_ICON[item.confidence]}
            size={16}
            color={confidenceColor}
          />
          <Text style={[styles.confidenceText, { color: colors.textSecondary }]}>
            {t.scanner.confidence[item.confidence]}
          </Text>
        </View>
      ) : null}

      <View style={styles.amountRow}>
        <StepButton
          icon="minus"
          label={t.scanner.decrease(step)}
          onPress={() => onStep(-AMOUNT_STEP)}
          testID={`review-minus-${item.key}`}
        />
        <AmountInput
          key={item.amount}
          amount={item.amount}
          unit={unit}
          label={t.scanner.amountLabel(item.label)}
          onCommit={onSetAmount}
          testID={`review-amount-${item.key}`}
        />
        <StepButton
          icon="plus"
          label={t.scanner.increase(step)}
          onPress={() => onStep(AMOUNT_STEP)}
          testID={`review-plus-${item.key}`}
        />
      </View>

      <View style={styles.multipliers}>
        {MULTIPLIERS.map((factor) => {
          const label = t.scanner.multipliers[String(factor) as keyof typeof t.scanner.multipliers];
          return (
            <Chip
              key={factor}
              label={label}
              selected={active === factor}
              onPress={() => onMultiply(factor)}
              testID={`review-mult-${factor}-${item.key}`}
            />
          );
        })}
      </View>

      <Text style={[styles.nutrients, { color: colors.text }]} testID={`review-kcal-${item.key}`}>
        {`${formatKcalValue(nutrients.energy_kcal)} · ${macros}`}
      </Text>

      <FoodChoiceModal
        visible={choosing}
        itemLabel={item.label}
        unit={item.unit}
        options={item.options}
        selectedId={item.choice.foodId}
        onSelect={onSwap}
        onClose={() => setChoosing(false)}
      />
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: 'minus' | 'plus';
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.stepButton,
        { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
      testID={testID}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.text} />
      <Text style={[styles.stepLabel, { color: colors.text }]}>{AMOUNT_STEP}</Text>
    </Pressable>
  );
}

/** Quantidade digitável; vale ao sair do campo (texto inválido volta ao valor anterior). */
function AmountInput({
  amount,
  unit,
  label,
  onCommit,
  testID,
}: {
  amount: number;
  unit: string;
  label: string;
  onCommit: (amount: number) => void;
  testID: string;
}) {
  const colors = useTheme();
  const [text, setText] = useState(formatInputNumber(amount));
  const [focused, setFocused] = useState(false);
  const commit = () => {
    setFocused(false);
    const value = parseDecimal(text);
    if (value !== null && value > 0 && value !== amount) onCommit(value);
    else setText(formatInputNumber(amount));
  };
  return (
    <View
      style={[
        styles.amountBox,
        {
          borderColor: focused ? colors.primary : colors.border,
          borderWidth: focused ? 2 : 1,
          backgroundColor: colors.background,
        },
      ]}>
      <TextInput
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        returnKeyType="done"
        selectTextOnFocus
        accessibilityLabel={label}
        style={[styles.amountInput, { color: colors.text }]}
        testID={testID}
      />
      <Text style={[styles.amountUnit, { color: colors.textSecondary }]}>{unit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.two,
    gap: spacing.one,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  label: { flex: 1, fontSize: fontSize.body, fontWeight: '700' },
  iconButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.one,
  },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    minHeight: minTouchTarget,
  },
  badge: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    paddingHorizontal: spacing.one,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  matchName: { flex: 1, fontSize: fontSize.small },
  confidence: { flexDirection: 'row', alignItems: 'center', gap: spacing.half },
  confidenceText: { fontSize: fontSize.small },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  stepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: minTouchTarget + 16,
    height: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  stepLabel: { fontSize: fontSize.small, fontWeight: '600' },
  amountBox: {
    flex: 1,
    // Sem isto, no navegador o <input> mantém a largura padrão (~20 caracteres) e vaza da linha.
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: minTouchTarget,
    borderRadius: radius.md,
    paddingHorizontal: spacing.two,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.body,
    fontWeight: '600',
    textAlign: 'right',
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  amountUnit: { fontSize: fontSize.body, marginLeft: spacing.half },
  multipliers: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.one },
  nutrients: { fontSize: fontSize.small, fontWeight: '600' },
});
