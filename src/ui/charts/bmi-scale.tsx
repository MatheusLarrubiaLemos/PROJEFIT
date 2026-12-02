import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BMI_CLASSES, classifyBmi, type BmiClass } from '@/core/bmi';
import { formatNumber } from '@/i18n/format';
import { t } from '@/i18n';
import { useColorScheme } from '@/ui/hooks/use-color-scheme';
import { useTheme } from '@/ui/hooks/use-theme';
import { bmiScaleColors, fontSize, spacing } from '@/ui/theme';

/** Limites visuais das classes abertas (só para posicionar o marcador). */
const OPEN_LOW = 13;
const OPEN_HIGH = 50;
const MARKER = 14;
const MARKER_LABEL_WIDTH = 120;
/** Caixas dos textos embaixo da barra, centradas no ponto (o texto pode ser mais estreito). */
const TICK_WIDTH = 40;
const GROUP_LABEL_WIDTH = 96;
/** Teto da fonte do sistema para os textos da escala (o valor e a classe ficam grandes no card). */
const MAX_FONT_SCALE = 1.2;

/**
 * Largura relativa de cada classe na barra. A escala é ordinal (não proporcional ao IMC) e os
 * limites numéricos ficam escritos embaixo. Normal e Sobrepeso têm o triplo da largura: os nomes
 * cabem sem encostar um no outro numa tela de 360 dp e o marcador tem mais resolução onde está a
 * maioria das pessoas.
 */
const WEIGHTS: Record<BmiClass, number> = {
  thinness_3: 1,
  thinness_2: 1,
  thinness_1: 1,
  normal: 3,
  overweight: 3,
  obesity_1: 1,
  obesity_2: 1,
  obesity_3: 1,
};

type BmiGroup = keyof typeof t.bmi.groups;

const GROUP_OF: Record<BmiClass, BmiGroup> = {
  thinness_3: 'thinness',
  thinness_2: 'thinness',
  thinness_1: 'thinness',
  normal: 'normal',
  overweight: 'overweight',
  obesity_1: 'obesity',
  obesity_2: 'obesity',
  obesity_3: 'obesity',
};

const TOTAL_WEIGHT = BMI_CLASSES.reduce((sum, c) => sum + WEIGHTS[c.cls], 0);

/**
 * Cada classe com o peso, o peso acumulado antes dela e o fim (0–1) na barra. Acumula os pesos
 * inteiros e só divide no fim, para as pontas darem exatamente 0 e 1.
 */
const SEGMENTS = BMI_CLASSES.map((c, i) => {
  const before = BMI_CLASSES.slice(0, i).reduce((sum, prev) => sum + WEIGHTS[prev.cls], 0);
  return {
    cls: c.cls,
    min: c.min,
    max: c.max,
    end: (before + WEIGHTS[c.cls]) / TOTAL_WEIGHT,
    weight: WEIGHTS[c.cls],
    startWeight: before,
  };
});

/** Grupos com o nome centrado embaixo da barra (Magreza, Normal, Sobrepeso, Obesidade). */
const GROUPS = (Object.keys(t.bmi.groups) as BmiGroup[]).map((key) => {
  const members = SEGMENTS.filter((s) => GROUP_OF[s.cls] === key);
  const start = members[0]?.startWeight ?? 0;
  const weight = members.reduce((sum, s) => sum + s.weight, 0);
  return { key, center: (start + weight / 2) / TOTAL_WEIGHT };
});

/** Limites entre as classes (16, 17, 18,5, 25, 30, 35, 40) e a posição de cada um. */
const BOUNDARIES = SEGMENTS.filter((s) => Number.isFinite(s.max)).map((s) => ({
  label: formatNumber(s.max, Number.isInteger(s.max) ? 0 : 1),
  position: s.end,
}));

/** Posição (0–1) do IMC na escala (§9 BmiScale). */
export function bmiScalePosition(bmi: number): number {
  const cls = classifyBmi(bmi).cls;
  const segment = SEGMENTS.find((s) => s.cls === cls);
  if (!segment) return 0;
  const lo = segment.min > 0 ? segment.min : OPEN_LOW;
  const hi = Number.isFinite(segment.max) ? segment.max : OPEN_HIGH;
  const within = Math.min(1, Math.max(0, (bmi - lo) / (hi - lo)));
  return (segment.startWeight + within * segment.weight) / TOTAL_WEIGHT;
}

/**
 * Onde fica o rótulo "Você: 27,8" (largura fixa) para não sair da barra nos IMCs extremos:
 * centrado no marcador quando cabe; senão encostado na borda, com o texto alinhado a ela.
 */
export function markerLabelPlacement(
  position: number,
  barWidth: number,
  labelWidth = MARKER_LABEL_WIDTH,
): { left: number; align: 'flex-start' | 'center' | 'flex-end' } {
  const centered = position * barWidth - labelWidth / 2;
  const maxLeft = Math.max(0, barWidth - labelWidth);
  if (centered < 0) return { left: 0, align: 'flex-start' };
  if (centered > maxLeft) return { left: maxLeft, align: 'flex-end' };
  return { left: centered, align: 'center' };
}

/**
 * Escala de IMC da OMS: 8 segmentos coloridos com os limites e os nomes dos grupos embaixo, e o
 * marcador do usuário com o valor em texto. O nome da classe fica no card (cor nunca sozinha).
 */
export function BmiScale({ bmi }: { bmi: number }) {
  const colors = useTheme();
  const scheme = useColorScheme();
  const palette = bmiScaleColors[scheme];
  const cls = classifyBmi(bmi);
  const position = bmiScalePosition(bmi);
  const value = formatNumber(bmi, 1);
  const label = t.bmiClasses[cls.cls];
  const [barWidth, setBarWidth] = useState(0);

  // Antes de medir a barra (1º quadro), o rótulo fica centrado pela porcentagem.
  const placement = barWidth > 0 ? markerLabelPlacement(position, barWidth) : undefined;
  const labelStyle = placement
    ? { left: placement.left, alignItems: placement.align }
    : { left: `${position * 100}%` as const, marginLeft: -MARKER_LABEL_WIDTH / 2 };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t.bmi.scaleA11y(value, label)}
      testID="bmi-scale"
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
      <View style={styles.markerRow}>
        <View style={[styles.markerLabel, labelStyle]}>
          <Text style={[styles.markerText, { color: colors.text }]} numberOfLines={1}>
            {t.bmi.you(value)}
          </Text>
        </View>
      </View>
      <View style={styles.barWrapper}>
        <View style={styles.bar}>
          {SEGMENTS.map((s) => (
            <View
              key={s.cls}
              style={[styles.segment, { flex: s.weight, backgroundColor: palette[s.cls] }]}
            />
          ))}
        </View>
        <View
          style={[
            styles.marker,
            {
              left: `${position * 100}%`,
              backgroundColor: palette[cls.cls],
              borderColor: colors.surface,
            },
          ]}
        />
      </View>
      <View style={styles.row}>
        {BOUNDARIES.map((b) => (
          <Text
            key={b.label}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.tick, { left: `${b.position * 100}%`, color: colors.textSecondary }]}>
            {b.label}
          </Text>
        ))}
      </View>
      <View style={styles.row}>
        {GROUPS.map((g) => (
          <Text
            key={g.key}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}
            style={[styles.group, { left: `${g.center * 100}%`, color: colors.textSecondary }]}>
            {t.bmi.groups[g.key]}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  markerRow: { height: 20, marginBottom: spacing.half },
  markerLabel: { position: 'absolute', width: MARKER_LABEL_WIDTH, alignItems: 'center' },
  markerText: { fontSize: fontSize.small, fontWeight: '700' },
  barWrapper: { height: MARKER + 4, justifyContent: 'center' },
  // 2 px de espaço entre os segmentos: o fundo transparente mostra a superfície do card.
  bar: { flexDirection: 'row', gap: 2, height: 10 },
  segment: { borderRadius: 4 },
  marker: {
    position: 'absolute',
    width: MARKER + 4,
    height: MARKER + 4,
    marginLeft: -(MARKER + 4) / 2,
    borderRadius: (MARKER + 4) / 2,
    borderWidth: 2,
  },
  // Altura fixa: os textos são absolutos e cabem até a fonte do sistema em 1,2×.
  row: { height: 20, marginTop: spacing.half },
  tick: {
    position: 'absolute',
    width: TICK_WIDTH,
    marginLeft: -TICK_WIDTH / 2,
    textAlign: 'center',
    fontSize: fontSize.caption,
    lineHeight: 16,
  },
  group: {
    position: 'absolute',
    width: GROUP_LABEL_WIDTH,
    marginLeft: -GROUP_LABEL_WIDTH / 2,
    textAlign: 'center',
    fontSize: fontSize.caption,
    lineHeight: 16,
  },
});
