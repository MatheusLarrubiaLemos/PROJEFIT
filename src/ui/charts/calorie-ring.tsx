import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, statusColors } from '@/ui/theme';

interface CalorieRingProps {
  /** Consumido ÷ meta (pode passar de 1); `null` sem meta. */
  fraction: number | null;
  centerValue: string;
  centerLabel: string;
  accessibilityLabel: string;
  size?: number;
}

/**
 * Anel de calorias (§9 CalorieRing): arco do consumido sobre a meta, a partir das 12 h. Passou da
 * meta, o excedente aparece por cima na cor de atenção — sempre com o texto ao lado (cor nunca
 * sozinha).
 */
export function CalorieRing({
  fraction,
  centerValue,
  centerLabel,
  accessibilityLabel,
  size = 148,
}: CalorieRingProps) {
  const colors = useTheme();
  const stroke = 14;
  const r = size / 2 - stroke / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const consumed = Math.min(1, Math.max(0, fraction ?? 0)) * circumference;
  const excess = Math.min(1, Math.max(0, (fraction ?? 0) - 1)) * circumference;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
      testID="calorie-ring">
      <Svg width={size} height={size}>
        <G transform={`rotate(-90 ${c} ${c})`}>
          <Circle cx={c} cy={c} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
          {consumed > 0 ? (
            <Circle
              cx={c}
              cy={c}
              r={r}
              stroke={colors.primary}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${consumed} ${circumference}`}
            />
          ) : null}
          {excess > 0 ? (
            <Circle
              cx={c}
              cy={c}
              r={r}
              stroke={statusColors.attention}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${excess} ${circumference}`}
              testID="calorie-ring-excess"
            />
          ) : null}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        <Text style={[styles.value, { color: colors.text }]}>{centerValue}</Text>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{centerLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: fontSize.headline, fontWeight: '700' },
  label: { fontSize: fontSize.small },
});
