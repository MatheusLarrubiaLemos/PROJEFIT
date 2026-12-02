import { useEffect, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

import { initDatabase, type ExpoDb } from './client';
import { DbContext } from './db-context';

type State =
  { status: 'loading' } | { status: 'ready'; db: ExpoDb } | { status: 'error'; error: Error };

/**
 * Libera as telas só depois de abrir o banco, aplicar as migrations e carregar a TACO (§6.2).
 * No render do servidor (web) fica em "Preparando…"; o banco abre no aparelho/navegador.
 */
export function DatabaseProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    initDatabase().then(
      (db) => {
        if (!cancelled) setState({ status: 'ready', db });
      },
      (e: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', error: e instanceof Error ? e : new Error(String(e)) });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  if (state.status === 'error') {
    return (
      <DatabaseStatus message={`${t.database.error}\n${state.error.message}`} onRetry={retry} />
    );
  }
  if (state.status === 'loading') return <DatabaseStatus message={t.database.preparing} loading />;
  return <DbContext.Provider value={state.db}>{children}</DbContext.Provider>;
}

function DatabaseStatus({
  message,
  loading = false,
  onRetry,
}: {
  message: string;
  loading?: boolean;
  onRetry?: () => void;
}) {
  const colors = useTheme();
  return (
    <View
      style={[styles.center, { backgroundColor: colors.background }]}
      accessibilityLiveRegion="polite">
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      <Text style={[styles.message, { color: loading ? colors.textSecondary : colors.danger }]}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.retry,
            { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Text style={{ color: colors.onPrimary, fontWeight: '600' }}>{t.database.retry}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.three },
  message: { marginTop: spacing.two, fontSize: fontSize.body, textAlign: 'center' },
  retry: {
    marginTop: spacing.three,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.three,
    borderRadius: radius.md,
    justifyContent: 'center',
  },
});
