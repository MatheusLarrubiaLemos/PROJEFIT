import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { runScan } from '@/features/scanner/session';
import { MAX_TEXT_LENGTH } from '@/server/contract';
import { formatDayLabel } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Chip } from '@/ui/components/chip';
import { Screen } from '@/ui/components/screen';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';

/** "Descrever (IA)": a refeição em texto livre vira a mesma revisão da foto (§7.5, modo texto). */
export default function DescribeMealScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  // "Editar descrição" na revisão volta para cá com o texto enviado.
  const params = useLocalSearchParams<{ text?: string | string[] }>();
  const [text, setText] = useState(() => {
    const initial = Array.isArray(params.text) ? params.text[0] : params.text;
    return (initial ?? '').slice(0, MAX_TEXT_LENGTH);
  });
  const [error, setError] = useState<string | undefined>();

  const submit = () => {
    const description = text.trim();
    if (!description) {
      setError(t.scanner.describeEmpty);
      return;
    }
    void runScan(db, { mode: 'text', text: description }, target);
    router.replace('/scanner/revisar');
  };

  return (
    <Screen
      testID="describe-screen"
      footer={
        <Button label={t.scanner.describeSubmit} onPress={submit} testID="describe-submit" />
      }>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {`${t.diary.meals[target.meal]} · ${formatDayLabel(target.date, today)}`}
      </Text>
      <TextField
        label={t.scanner.describeLabel}
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError(undefined);
        }}
        placeholder={t.scanner.describePlaceholder}
        hint={t.scanner.describeHint}
        error={error}
        maxLength={MAX_TEXT_LENGTH}
        multiline
        testID="describe-input"
      />
      <Text style={[styles.count, { color: colors.textSecondary }]}>
        {t.scanner.describeCount(text.length, MAX_TEXT_LENGTH)}
      </Text>
      <View style={styles.examples}>
        <Text style={[styles.examplesLabel, { color: colors.text }]}>
          {t.scanner.describeExamplesLabel}
        </Text>
        {t.scanner.describeExamples.map((example) => (
          <Chip
            key={example}
            label={example}
            selected={text === example}
            onPress={() => {
              setText(example);
              setError(undefined);
            }}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: fontSize.body },
  count: { fontSize: fontSize.caption, textAlign: 'right', marginTop: -spacing.one },
  examples: { gap: spacing.one, alignItems: 'flex-start' },
  examplesLabel: { fontSize: fontSize.body, fontWeight: '600' },
});
