import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';

import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

interface ToastAction {
  label: string;
  onPress: () => void;
}

interface Toast {
  id: number;
  message: string;
  actions: ToastAction[];
}

interface ToastState {
  toast: Toast | null;
  /** Até duas ações (ex.: "Desfazer" e "Revisar"). */
  show: (message: string, action?: ToastAction | readonly ToastAction[]) => void;
  hide: () => void;
}

let nextId = 1;

/** Aviso curto no rodapé (ex.: "Item excluído · Desfazer"). Um por vez; some sozinho. */
export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (message, action) =>
    set({
      toast: {
        id: nextId++,
        message,
        actions:
          action === undefined ? [] : Array.isArray(action) ? [...action] : [action as ToastAction],
      },
    }),
  hide: () => set({ toast: null }),
}));

const DURATION_MS = 6000;

/** Mostra o aviso atual; anunciado ao leitor de tela. */
export function ToastHost({ bottom = spacing.two }: { bottom?: number }) {
  const colors = useTheme();
  const toast = useToast((s) => s.toast);
  const hide = useToast((s) => s.hide);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(hide, DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, hide]);
  if (!toast) return null;
  return (
    <View
      style={[styles.toast, { bottom, backgroundColor: colors.text }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      testID="toast">
      <Text style={[styles.message, { color: colors.background }]}>{toast.message}</Text>
      {toast.actions.map((action, i) => (
        <Pressable
          key={action.label}
          onPress={() => {
            // Fecha antes de agir: um segundo toque não encontra mais a ação.
            hide();
            action.onPress();
          }}
          accessibilityRole="button"
          style={styles.action}
          testID={i === 0 ? 'toast-action' : `toast-action-${i}`}>
          <Text style={[styles.actionLabel, { color: colors.background }]}>{action.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.two,
    right: spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.one,
    paddingLeft: spacing.two,
    paddingRight: spacing.one,
    borderRadius: radius.md,
    minHeight: minTouchTarget + 4,
  },
  message: { flex: 1, fontSize: fontSize.small, paddingVertical: spacing.one },
  action: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: fontSize.body, fontWeight: '700', textDecorationLine: 'underline' },
});
