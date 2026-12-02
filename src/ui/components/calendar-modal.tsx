import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import type { IsoDate } from '@/core/types';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Calendar } from '@/ui/components/calendar';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, radius, spacing } from '@/ui/theme';

/** Calendário num modal, com "Ir para hoje" quando outro dia está escolhido. */
export function CalendarModal({
  visible,
  selected,
  today,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: IsoDate;
  today: IsoDate;
  onSelect: (date: IsoDate) => void;
  onClose: () => void;
}) {
  const colors = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Fundo clicável como irmão da folha (botão dentro de botão é HTML inválido na web). */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t.diary.calendarTitle}
          </Text>
          <Calendar
            selected={selected}
            today={today}
            onSelect={(date) => {
              onClose();
              onSelect(date);
            }}
          />
          {selected !== today ? (
            <Button
              label={t.diary.goToday}
              variant="secondary"
              onPress={() => {
                onClose();
                onSelect(today);
              }}
            />
          ) : null}
          <Button label={t.common.close} variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.two,
  },
  sheet: { borderRadius: radius.card, padding: spacing.two, gap: spacing.one },
  title: { fontSize: fontSize.title, fontWeight: '700' },
});
