import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { addDays, daysBetween } from '@/core/age';
import type { IsoDate } from '@/core/types';
import type { TrendPoint } from '@/core/weight-trend';
import { formatNumber } from '@/i18n/format';
import { useTheme } from '@/ui/hooks/use-theme';
import { chartFontFamily, fontSize, spacing, statusColors } from '@/ui/theme';

import { linearScale, nearestIndex, niceTicks } from './scales';

const PAD = { left: 40, right: 12, top: 12, bottom: 26 };
/** Acima disso, só a linha de tendência (pontos demais viram ruído e pesam no celular). */
const MAX_DOTS = 150;
const BAND_OPACITY = 0.14;

export interface WeightChartLabels {
  weighings: string;
  trend: string;
  target: string;
  healthy: string;
}

interface WeightChartProps {
  points: readonly TrendPoint[];
  fromDate: IsoDate;
  toDate: IsoDate;
  targetKg: number | null;
  healthy: { minKg: number; maxKg: number };
  labels: WeightChartLabels;
  /** Rótulo curto do eixo de datas ("1 nov"). */
  formatTick: (date: IsoDate) => string;
  /** Texto do ponto escolhido ("28 nov: 89,2 kg (tendência 89,6 kg)"). */
  formatSelected: (point: TrendPoint) => string;
  accessibilityLabel: string;
  height?: number;
}

/**
 * Peso (§9 WeightChart): pontos das pesagens, linha da tendência, meta tracejada e faixa saudável
 * sombreada. Tocar (ou arrastar) escolhe o dia mais próximo e mostra os valores acima do gráfico.
 * A tabela equivalente é o histórico de pesagens, logo abaixo na tela.
 */
export function WeightChart({
  points,
  fromDate,
  toDate,
  targetKg,
  healthy,
  labels,
  formatTick,
  formatSelected,
  accessibilityLabel,
  height = 220,
}: WeightChartProps) {
  const colors = useTheme();
  const [width, setWidth] = useState(0);
  // A data escolhida (não a posição): uma pesagem nova não faz a leitura pular de dia.
  const [selectedDate, setSelectedDate] = useState<IsoDate | null>(null);

  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const span = daysBetween(fromDate, toDate);
  // Um só dia: tudo no meio. Senão, proporcional à distância desde o início.
  const xOf = (date: IsoDate) =>
    span <= 0 ? PAD.left + plotW / 2 : PAD.left + (daysBetween(fromDate, date) / span) * plotW;
  const values = [
    ...points.flatMap((p) => [p.weightKg, p.trendKg]),
    ...(targetKg !== null ? [targetKg] : []),
  ];
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 4);
  const yMin = ticks[0] ?? 0;
  const yMax = ticks[ticks.length - 1] ?? 1;
  const yOf = linearScale([yMin, yMax], [PAD.top + plotH, PAD.top]);
  const xs = points.map((p) => xOf(p.date));
  const trendPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xs[i] ?? 0} ${yOf(p.trendKg)}`)
    .join(' ');
  const bandVisible = healthy.maxKg >= yMin && healthy.minKg <= yMax;
  const bandTop = yOf(Math.min(healthy.maxKg, yMax));
  const bandBottom = yOf(Math.max(healthy.minKg, yMin));
  // Até 4 datas no eixo, sem repetir e sem passar do fim do período.
  const dateTicks = [
    ...new Set([0, 1, 2, 3].map((k) => addDays(fromDate, Math.round((Math.max(0, span) * k) / 3)))),
  ];
  const found = selectedDate === null ? -1 : points.findIndex((p) => p.date === selectedDate);
  const shown = found >= 0 ? found : points.length - 1;
  const current = points[shown];
  const select = (x: number) => setSelectedDate(points[nearestIndex(xs, x)]?.date ?? null);

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.readout, { color: colors.text }]} testID="weight-readout">
        {current ? formatSelected(current) : ' '}
      </Text>
      <View
        style={{ height }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        testID="weight-chart">
        {width > 0 ? (
          <Svg width={width} height={height}>
            {bandVisible ? (
              <Rect
                x={PAD.left}
                y={bandTop}
                width={plotW}
                height={Math.max(0, bandBottom - bandTop)}
                fill={statusColors.good}
                opacity={BAND_OPACITY}
              />
            ) : null}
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
                {formatNumber(tick, Number.isInteger(tick) ? 0 : 1)}
              </SvgText>
            ))}
            {dateTicks.map((date, i) => (
              <SvgText
                key={`x${date}`}
                x={xOf(date)}
                y={height - 6}
                fontSize={11}
                fontFamily={chartFontFamily}
                fill={colors.textSecondary}
                textAnchor={
                  dateTicks.length === 1
                    ? 'middle'
                    : i === 0
                      ? 'start'
                      : i === dateTicks.length - 1
                        ? 'end'
                        : 'middle'
                }>
                {formatTick(date)}
              </SvgText>
            ))}
            {targetKg !== null ? (
              <Line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={yOf(targetKg)}
                y2={yOf(targetKg)}
                stroke={colors.text}
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
            ) : null}
            {points.length <= MAX_DOTS
              ? points.map((p, i) => (
                  <Circle
                    key={p.date}
                    cx={xs[i]}
                    cy={yOf(p.weightKg)}
                    r={4}
                    fill={colors.textSecondary}
                    opacity={0.55}
                  />
                ))
              : null}
            {points.length > 1 ? (
              <Path d={trendPath} stroke={colors.primary} strokeWidth={2} fill="none" />
            ) : null}
            {current ? (
              <>
                <Line
                  x1={xs[shown]}
                  x2={xs[shown]}
                  y1={PAD.top}
                  y2={PAD.top + plotH}
                  stroke={colors.textSecondary}
                  strokeWidth={1}
                />
                <Circle
                  cx={xs[shown]}
                  cy={yOf(current.trendKg)}
                  r={5}
                  fill={colors.primary}
                  stroke={colors.surface}
                  strokeWidth={2}
                />
              </>
            ) : null}
          </Svg>
        ) : null}
        {/* Camada de toque por cima do desenho (a posição do toque é relativa a ela). */}
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => points.length > 0}
          onResponderGrant={(e) => select(e.nativeEvent.locationX)}
          onResponderMove={(e) => select(e.nativeEvent.locationX)}
          onResponderTerminationRequest={() => true}
          testID="weight-chart-touch"
        />
      </View>
      <View style={styles.legend}>
        <LegendItem label={labels.weighings}>
          <View style={[styles.dot, { backgroundColor: colors.textSecondary, opacity: 0.55 }]} />
        </LegendItem>
        <LegendItem label={labels.trend}>
          <View style={[styles.line, { backgroundColor: colors.primary }]} />
        </LegendItem>
        {targetKg !== null ? (
          <LegendItem label={labels.target}>
            <View style={[styles.dashed, { borderColor: colors.text }]} />
          </LegendItem>
        ) : null}
        {bandVisible ? (
          <LegendItem label={labels.healthy}>
            <View
              style={[
                styles.band,
                { backgroundColor: statusColors.good, opacity: BAND_OPACITY * 2.5 },
              ]}
            />
          </LegendItem>
        ) : null}
      </View>
    </View>
  );
}

function LegendItem({ label, children }: { label: string; children: ReactNode }) {
  const colors = useTheme();
  return (
    <View style={styles.legendItem}>
      {children}
      <Text style={[styles.legendText, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.one },
  readout: { fontSize: fontSize.body, fontWeight: '600', minHeight: 22 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.two },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.half },
  legendText: { fontSize: fontSize.caption },
  dot: { width: 8, height: 8, borderRadius: 4 },
  line: { width: 18, height: 2, borderRadius: 1 },
  dashed: { width: 18, height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  band: { width: 14, height: 10, borderRadius: 2 },
});
