import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { spacing } from '@/ui/theme';

interface ScreenProps extends PropsWithChildren {
  /** Rodapé fixo (ex.: botão "Continuar"). */
  footer?: ReactNode;
  testID?: string;
}

/** Tela rolável com espaçamento padrão e rodapé fixo opcional; sobe com o teclado. */
export function Screen({ children, footer, testID }: ScreenProps) {
  const colors = useTheme();
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        testID={testID}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={[
            styles.footer,
            { borderTopColor: colors.border, backgroundColor: colors.background },
          ]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.two, gap: spacing.two, paddingBottom: spacing.four },
  footer: { padding: spacing.two, gap: spacing.one, borderTopWidth: StyleSheet.hairlineWidth },
});
