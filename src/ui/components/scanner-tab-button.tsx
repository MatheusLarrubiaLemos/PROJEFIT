import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';

const SIZE = 64;

interface ScannerTabButtonProps {
  onPress: () => void;
}

/**
 * Botão central grande da barra de abas (PLANO §8.1). Não é uma aba de verdade:
 * abre o scanner em tela cheia.
 */
export function ScannerTabButton({ onPress }: ScannerTabButtonProps) {
  const colors = useTheme();

  return (
    <View style={styles.slot}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t.scannerButton.label}
        accessibilityHint={t.scannerButton.hint}
        testID="scanner-tab-button"
        hitSlop={8}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.primary,
            borderColor: colors.surface,
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        <MaterialCommunityIcons name="camera-outline" size={30} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    marginTop: -SIZE / 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    elevation: 4,
    boxShadow: '0px 2px 6px rgba(0, 0, 0, 0.25)',
  },
});
