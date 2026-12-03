import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  suffix?: string;
  maxLength?: number;
  /** Caixa de várias linhas (ex.: descrição da refeição). */
  multiline?: boolean;
  testID?: string;
}

/**
 * Campo de texto com rótulo visível, dica, sufixo de unidade e erro anunciado ao leitor de tela.
 * O foco aparece na própria caixa (borda de 2 px na cor primária, ou de erro); o contorno padrão
 * do navegador fica desligado para não desenhar um retângulo dentro da caixa arredondada.
 */
export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  hint,
  error,
  keyboardType,
  suffix,
  maxLength,
  multiline = false,
  testID,
}: TextFieldProps) {
  const colors = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          focused && styles.inputRowFocused,
          { borderColor, backgroundColor: colors.surface },
        ]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          keyboardType={keyboardType}
          maxLength={maxLength}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={hint}
          testID={testID}
          style={[styles.input, multiline && styles.multiline, { color: colors.text }]}
        />
        {suffix ? (
          <Text style={[styles.suffix, { color: colors.textSecondary }]}>{suffix}</Text>
        ) : null}
      </View>
      {hint && !error ? (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text>
      ) : null}
      {error ? (
        <Text
          style={[styles.hint, { color: colors.danger }]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.half },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchTarget + 4,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.two,
  },
  // 1 px a mais de borda no foco, 1 px a menos de recuo: o texto não se mexe.
  inputRowFocused: { borderWidth: 2, paddingHorizontal: spacing.two - 1 },
  // Na web, troca o anel de foco "auto" do navegador (que ignora a largura) por um contorno
  // sólido de 0 px; o foco visível fica na borda da caixa.
  input: {
    flex: 1,
    fontSize: fontSize.body,
    paddingVertical: spacing.one,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top', paddingTop: spacing.one + 2 },
  suffix: { fontSize: fontSize.body, marginLeft: spacing.one },
  hint: { fontSize: fontSize.small },
});
