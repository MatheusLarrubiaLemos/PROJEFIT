import { router } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/db-context';
import { mutate, useDbQuery } from '@/db/live';
import { deleteQueued, listQueue } from '@/db/repositories/scan-queue';
import type { QueueRow } from '@/db/schema';
import { runScan } from '@/features/scanner/session';
import { formatDayLabel } from '@/i18n/format';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useOnce } from '@/ui/hooks/use-once';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, radius, spacing } from '@/ui/theme';
import { ToastHost, useToast } from '@/ui/toast';

const photoUri = (row: QueueRow) => `data:image/jpeg;base64,${row.imageBase64}`;

/**
 * Fotos para analisar depois (Fase 9): tiradas sem internet (ou quando a análise falhou).
 * "Analisar agora" tira a foto da fila e abre a revisão; se falhar de novo, a revisão oferece
 * guardar outra vez.
 */
export default function ScanQueueScreen() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const showToast = useToast((s) => s.show);
  const once = useOnce();
  const queue = useDbQuery((d) => listQueue(d));
  const q = t.scanner.queue;

  const analyze = once((row: QueueRow) => {
    mutate(db, (d) => deleteQueued(d, row.id));
    void runScan(
      db,
      {
        mode: 'photo',
        image: { data: row.imageBase64, mediaType: 'image/jpeg' },
        previewUri: photoUri(row),
        width: row.width,
        height: row.height,
      },
      { date: row.date, meal: row.meal },
    );
    router.push('/scanner/revisar');
  });

  const remove = (row: QueueRow) => {
    mutate(db, (d) => deleteQueued(d, row.id));
    showToast(q.deleted);
  };

  return (
    <View style={styles.flex}>
      <Screen testID="queue-screen">
        {queue.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]} testID="queue-empty">
            {q.empty}
          </Text>
        ) : (
          queue.map((row) => {
            const meal = t.diary.meals[row.meal];
            const day = formatDayLabel(row.date, today);
            return (
              <Card key={row.id} testID={`queue-item-${row.id}`}>
                <View style={styles.row}>
                  <Image
                    source={{ uri: photoUri(row) }}
                    style={[styles.photo, { backgroundColor: colors.surfaceAlt }]}
                    accessibilityLabel={q.photoA11y(meal, day)}
                    accessible
                  />
                  <Text style={[styles.label, { color: colors.text }]}>{q.item(meal, day)}</Text>
                </View>
                <Button
                  label={q.analyze}
                  onPress={() => analyze(row)}
                  testID={`queue-analyze-${row.id}`}
                />
                <Button
                  label={q.delete}
                  variant="ghost"
                  onPress={() => remove(row)}
                  testID={`queue-delete-${row.id}`}
                />
              </Card>
            );
          })
        )}
      </Screen>
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { fontSize: fontSize.body, textAlign: 'center', paddingVertical: spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.two },
  photo: { width: 72, height: 72, borderRadius: radius.md },
  label: { flex: 1, fontSize: fontSize.body },
});
