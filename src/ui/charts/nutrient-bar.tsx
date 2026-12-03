import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { statusColors } from '@/ui/theme';

/** A barra vai até 150% da referência; o marcador de 100% fica a 2/3 da largura. */
export const BAR_SCALE_MAX = 150;
const MARKER_AT = (100 / BAR_SCALE_MAX) * 100;
/** Espaço entre o trecho dentro da referência e o excedente (2 px da superfície). */
const SEGMENT_GAP = 2;

export type NutrientBarKind = 'min' | 'target' | 'limit';

interface NutrientBarProps {
  /** % da referência: meta mínima, meta aproximada, limite ou UL. */
  percent: number;
  /**
   * - `min`: chegar a 100% é o objetivo (passar não é problema);
   * - `target`: meta aproximada; o que passa de 100% aparece na cor de atenção;
   * - `limit`: limite; a zona depois de 100% fica marcada e o excedente na cor de atenção.
   */
  kind: NutrientBarKind;
  /** Passou do limite superior (UL): a barra inteira na cor de atenção. */
  alert?: boolean;
}

const widthOf = (pct: number) =>
  `${(Math.min(Math.max(pct, 0), BAR_SCALE_MAX) / BAR_SCALE_MAX) * 100}%` as const;

/**
 * Barra de % de um nutriente (§9 NutrientBar), com marcador de 100% e zona de limite. Só
 * decorativa: o texto da linha (valor, %, estado) diz tudo ao leitor de tela, e a cor nunca vem
 * sozinha.
 */
export function NutrientBar({ percent, kind, alert = false }: NutrientBarProps) {
  const colors = useTheme();
  const within = Math.min(percent, 100);
  const excess = kind === 'min' ? 0 : Math.max(0, percent - 100);
  const baseColor = alert
    ? statusColors.attention
    : kind === 'limit'
      ? colors.textSecondary
      : colors.primary;
  return (
    <View
      style={styles.wrapper}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none">
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        {kind === 'limit' ? (
          <View
            style={[
              styles.zone,
              { left: `${MARKER_AT}%`, backgroundColor: statusColors.attention },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.fill,
            { width: widthOf(kind === 'min' ? percent : within), backgroundColor: baseColor },
          ]}
        />
        {excess > 0 ? (
          <View
            style={[
              styles.excess,
              {
                left: `${MARKER_AT}%`,
                width: widthOf(Math.min(excess, BAR_SCALE_MAX - 100)),
                marginLeft: SEGMENT_GAP,
                backgroundColor: statusColors.attention,
              },
            ]}
          />
        ) : null}
      </View>
      <View
        style={[styles.marker, { left: `${MARKER_AT}%`, backgroundColor: colors.textSecondary }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { height: 14, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  zone: { position: 'absolute', top: 0, bottom: 0, right: 0, opacity: 0.25 },
  fill: { height: 8, borderRadius: 4 },
  excess: { position: 'absolute', top: 0, height: 8, borderRadius: 4 },
  marker: { position: 'absolute', top: 0, width: 2, height: 14, marginLeft: -1, borderRadius: 1 },
});
