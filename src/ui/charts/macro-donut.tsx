import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, spacing } from '@/ui/theme';

export interface DonutSlice {
  key: string;
  label: string;
  /** Valor que define o tamanho da fatia (energia em kcal). */
  value: number;
  color: string;
  /** Texto da legenda depois do nome (ex.: "159 g · 25%"). */
  detail: string;
}

/** No máximo 5 fatias por pizza (§9): o resto vira "Outros". */
export const MAX_SLICES = 5;

export function foldSlices(
  slices: readonly DonutSlice[],
  othersLabel: string,
  othersColor: string,
): DonutSlice[] {
  if (slices.length <= MAX_SLICES) return [...slices];
  const kept = slices.slice(0, MAX_SLICES - 1);
  const rest = slices.slice(MAX_SLICES - 1);
  const value = rest.reduce((sum, s) => sum + s.value, 0);
  return [...kept, { key: 'others', label: othersLabel, value, color: othersColor, detail: '' }];
}

interface RingProps {
  slices: readonly DonutSlice[];
  radius: number;
  thickness: number;
  size: number;
  /** Cor do anel vazio (sem nenhuma fatia com valor). */
  trackColor: string;
}

/**
 * Um anel começando no topo (12 h), no sentido horário. Entre as fatias fica um espaço de 2 px
 * transparente, que mostra a superfície do card. O `transform` em texto funciona igual no
 * nativo e na web; `rotation`/`origin` gera o atributo `transform-origin`, que o React DOM rejeita.
 */
function Ring({ slices, radius, thickness, size, trackColor }: RingProps) {
  const circumference = 2 * Math.PI * radius;
  const visible = slices.filter((s) => s.value > 0);
  const total = visible.reduce((sum, s) => sum + s.value, 0);
  const gap = visible.length > 1 ? 2 : 0;
  const c = size / 2;
  let offset = 0;
  return (
    <G transform={`rotate(-90 ${c} ${c})`}>
      {total === 0 ? (
        <Circle cx={c} cy={c} r={radius} stroke={trackColor} strokeWidth={thickness} fill="none" />
      ) : (
        visible.map((slice) => {
          const length = (slice.value / total) * circumference;
          const dash = Math.max(0, length - gap);
          const circle = (
            <Circle
              key={slice.key}
              cx={c}
              cy={c}
              r={radius}
              stroke={slice.color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
            />
          );
          offset += length;
          return circle;
        })
      )}
    </G>
  );
}

interface MacroDonutProps {
  slices: readonly DonutSlice[];
  /** Texto grande no centro (ex.: "2.550"). */
  centerValue: string;
  /** Texto pequeno no centro (ex.: "kcal"). */
  centerLabel: string;
  /** Anel interno (variante comparativa: externo = consumido, interno = meta). */
  inner?: readonly DonutSlice[];
  /** Descrição para o leitor de tela. */
  accessibilityLabel: string;
  size?: number;
  testID?: string;
}

/** Rosca de energia por macronutriente (§9 MacroDonut), com legenda sempre visível. */
export function MacroDonut({
  slices,
  centerValue,
  centerLabel,
  inner,
  accessibilityLabel,
  size = 168,
  testID,
}: MacroDonutProps) {
  const colors = useTheme();
  const thickness = inner ? 16 : 22;
  const outerRadius = size / 2 - thickness / 2;
  const innerThickness = 10;
  const innerRadius = outerRadius - thickness / 2 - 4 - innerThickness / 2;

  return (
    <View style={styles.wrapper} testID={testID}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Ring
            slices={slices}
            radius={outerRadius}
            thickness={thickness}
            size={size}
            trackColor={colors.surfaceAlt}
          />
          {inner ? (
            <Ring
              slices={inner}
              radius={innerRadius}
              thickness={innerThickness}
              size={size}
              trackColor={colors.surfaceAlt}
            />
          ) : null}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text style={[styles.centerValue, { color: colors.text }]}>{centerValue}</Text>
          <Text style={[styles.centerLabel, { color: colors.textSecondary }]}>{centerLabel}</Text>
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((slice) => (
          <View key={slice.key} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: slice.color }]} />
            <Text style={[styles.legendText, { color: colors.text }]}>
              {slice.label}
              {slice.detail ? (
                <Text style={{ color: colors.textSecondary }}>{` ${slice.detail}`}</Text>
              ) : null}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexDirection: 'row', alignItems: 'center', gap: spacing.two, flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerValue: { fontSize: fontSize.headline, fontWeight: '700' },
  centerLabel: { fontSize: fontSize.small },
  legend: { flex: 1, minWidth: 150, gap: spacing.one },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.one },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  legendText: { flex: 1, fontSize: fontSize.small },
});
