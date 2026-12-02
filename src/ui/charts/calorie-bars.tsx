import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import type { DayCalories } from '@/core/progress';
import type { IsoDate } from '@/core/types';
import { formatNumber } from '@/i18n/format';
import { useTheme } from '@/ui/hooks/use-theme';
import { chartFontFamily, fontSize, spacing } from '@/ui/theme';

import { linearScale, nearestIndex, niceTicks } from './scales';

const PAD = { left: 40, right: 8, top: 12, bottom: 22 };
const RADIUS = 4;

interface CalorieBarsProps {
  days: readonly DayCalories[];
  goalKcal: number | null;
  goalLabel: string;
  /** Rótulo do eixo de datas (dia do mês). */
  formatTick: (date: IsoDate) => string;
  /** Texto do dia escolhido ("seg. 30 de nov.: 2.130 kcal" ou "… sem registro"). */
  formatSelected: (day: DayCalories) => string;
  accessibilityLabel: string;
  height?: number;
}

/** Barra com o topo arredondado (4 px) e a base reta no zero. */
function barPath(x: number, w: number, top: number, base: number): string {
  const r = Math.min(RADIUS, w / 2, Math.max(0, base - top));
  return `M${x} ${base} L${x} ${top + r} Q${x} ${top} ${x + r} ${top} L${x + w - r} ${top} Q${x + w} ${top} ${x + w} ${top + r} L${x + w} ${base} Z`;
}

/**
 * Calorias por dia × meta (§9 CalorieBars): uma barra por dia registrado, linha tracejada da meta.
 * Dias sem registro ficam só com uma marca curta no zero. Tocar mostra o valor do dia.
 */
export function CalorieBars({
  days,
  goalKcal,
  goalLabel,
  formatTick,
  formatSelected,
  accessibilityLabel,
  height = 190,
}: CalorieBarsProps) {
  const colors = useTheme();
  const [width, setWidth] = useState(0);
  // A data escolhida (não a posição): trocar 7/30 dias não faz a leitura pular de dia.
  const [selectedDate, setSelectedDate] = useState<IsoDate | null>(null);
  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const max = Math.max(goalKcal ?? 0, ...days.map((d) => d.kcal), 1);
  const ticks = niceTicks(0, max * 1.05, 3);
  const yMax = ticks[ticks.length - 1] ?? max;
  const yOf = linearScale([0, yMax], [PAD.top + plotH, PAD.top]);
  const band = plotW / Math.max(1, days.length);
  const barW = Math.max(2, Math.min(28, band - 2));
  const centers = days.map((_, i) => PAD.left + band * i + band / 2);
  const labelEvery = days.length > 10 ? 5 : 1;
  const found = selectedDate === null ? -1 : days.findIndex((d) => d.date === selectedDate);
  const shown = found >= 0 ? found : days.length - 1;
  const current = days[shown];
  const select = (x: number) => setSelectedDate(days[nearestIndex(centers, x)]?.date ?? null);
  const base = yOf(0);

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.readout, { color: colors.text }]} testID="bars-readout">
        {current ? formatSelected(current) : ' '}
      </Text>
      <View
        style={{ height }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        testID="calorie-bars">
        {width > 0 ? (
          <Svg width={width} height={height}>
            {ticks.map((tick) => (
              <Line
                key={`g${tick}`}
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke={colors.border}
                strokeWidth={StyleSheet.hairlineWidth}
              />
            ))}
            {ticks.map((tick) => (
              <SvgText
                key={`y${tick}`}
                x={PAD.left - 6}
                y={yOf(tick) + 4}
                fontSize={11}
                fontFamily={chartFontFamily}
                fill={colors.textSecondary}
                textAnchor="end">
                {formatNumber(tick, 0)}
              </SvgText>
            ))}
            {days.map((day, i) => {
              const cx = centers[i] ?? 0;
              if (!day.logged) {
                return (
                  <Line
                    key={day.date}
                    x1={cx - barW / 4}
                    x2={cx + barW / 4}
                    y1={base}
                    y2={base}
                    stroke={colors.textSecondary}
                    strokeWidth={2}
                  />
                );
              }
              return (
                <Path
                  key={day.date}
                  d={barPath(cx - barW / 2, barW, yOf(day.kcal), base)}
                  fill={colors.primary}
                  opacity={i === shown ? 1 : 0.7}
                />
              );
            })}
            {days.map((day, i) =>
              i % labelEvery === (days.length - 1) % labelEvery ? (
                <SvgText
                  key={`x${day.date}`}
                  x={centers[i]}
                  y={height - 6}
                  fontSize={11}
                  fontFamily={chartFontFamily}
                  fill={colors.textSecondary}
                  textAnchor="middle">
                  {formatTick(day.date)}
                </SvgText>
              ) : null,
            )}
            {goalKcal !== null ? (
              <>
                <Line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={yOf(goalKcal)}
                  y2={yOf(goalKcal)}
                  stroke={colors.text}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <SvgText
                  x={PAD.left + plotW}
                  y={yOf(goalKcal) - 4}
                  fontSize={11}
                  fontFamily={chartFontFamily}
                  fill={colors.text}
                  textAnchor="end">
                  {goalLabel}
                </SvgText>
              </>
            ) : null}
          </Svg>
        ) : null}
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => days.length > 0}
          onResponderGrant={(e) => select(e.nativeEvent.locationX)}
          onResponderMove={(e) => select(e.nativeEvent.locationX)}
          onResponderTerminationRequest={() => true}
          testID="calorie-bars-touch"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.one },
  readout: { fontSize: fontSize.body, fontWeight: '600', minHeight: 22 },
});
