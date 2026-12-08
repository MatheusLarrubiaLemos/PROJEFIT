import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { localIsoDate } from '@/core/dates';
import { useDb } from '@/db/db-context';
import { mutate } from '@/db/live';
import { listLogBetween } from '@/db/repositories/log';
import { listWeights } from '@/db/repositories/weights';
import type { AppDb } from '@/db/types';
import { applyMealReminders, getMealReminders } from '@/features/reminders/meal-reminders';
import { applyWeighReminder, getWeighReminder } from '@/features/reminders/weigh-reminder';
import { formatLongDate } from '@/i18n/format';
import { t } from '@/i18n';
import { ActionRow } from '@/ui/components/action-row';
import { Banner } from '@/ui/components/banner';
import { Button } from '@/ui/components/button';
import { Card } from '@/ui/components/card';
import { hapticSuccess } from '@/ui/haptics';
import { useTheme } from '@/ui/hooks/use-theme';
import { useToday } from '@/ui/hooks/use-today';
import { fontSize, spacing } from '@/ui/theme';
import { useToast } from '@/ui/toast';

import { createBackup, deleteAllData, parseBackup, restoreBackup, type Backup } from './backup';
import { diaryCsv, weightsCsv } from './csv';
import { pickTextFile, shareTextFile } from './files';

const CSV = 'text/csv';
const JSON_MIME = 'application/json';

type Pending = { kind: 'restore'; backup: Backup } | { kind: 'delete' } | null;

/** Lembretes seguem os dados: depois de restaurar ou apagar, reagenda (ou cancela) sem perguntar. */
function syncReminders(db: AppDb) {
  applyWeighReminder(getWeighReminder(db), { prompt: false }).catch(() => undefined);
  applyMealReminders(getMealReminders(db), { prompt: false }).catch(() => undefined);
}

/** "Seus dados" (§8.8, LGPD §11): exportar CSV, backup/restauração em JSON e apagar tudo. */
export function DataCard() {
  const db = useDb();
  const colors = useTheme();
  const today = useToday();
  const showToast = useToast((s) => s.show);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const d = t.data;

  const share = async (name: string, mime: string, content: string) => {
    setError(null);
    try {
      const result = await shareTextFile(name, mime, content);
      if (result === 'unavailable') setError(d.shareUnavailable);
      else showToast(d.exported);
    } catch {
      setError(d.exportError);
    }
  };

  const exportDiary = () => {
    const entries = listLogBetween(db, '0000-01-01', '9999-12-31');
    if (entries.length === 0) return showToast(d.nothingToExport);
    return share(`${d.fileDiary}-${today}.csv`, CSV, diaryCsv(entries));
  };
  const exportWeights = () => {
    const weights = listWeights(db);
    if (weights.length === 0) return showToast(d.nothingToExport);
    return share(`${d.fileWeights}-${today}.csv`, CSV, weightsCsv(weights));
  };
  const backup = () =>
    share(
      `${d.fileBackup}-${today}.json`,
      JSON_MIME,
      JSON.stringify(createBackup(db, new Date().toISOString()), null, 1),
    );

  const pickBackup = async () => {
    setError(null);
    setPending(null);
    let text: string | null;
    try {
      text = await pickTextFile();
    } catch {
      setError(d.restoreReadError);
      return;
    }
    if (text === null) return;
    const parsed = parseBackup(text, today);
    if (!parsed.ok) {
      setError(parsed.reason === 'json' ? d.restoreInvalidJson : d.restoreInvalidFormat);
      return;
    }
    setPending({ kind: 'restore', backup: parsed.backup });
  };

  const confirm = () => {
    if (!pending) return;
    setPending(null);
    if (pending.kind === 'restore') {
      try {
        mutate(db, (x) => restoreBackup(x, pending.backup));
      } catch {
        setError(d.restoreError);
        return;
      }
      syncReminders(db);
      hapticSuccess();
      showToast(d.restored);
      return;
    }
    mutate(db, (x) => deleteAllData(x));
    syncReminders(db);
    showToast(d.deleted);
  };

  return (
    <Card title={d.title} testID="data-card">
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{d.hint}</Text>
      <ActionRow
        icon="file-delimited-outline"
        title={d.exportDiary}
        description={d.exportHint}
        onPress={exportDiary}
        testID="data-export-diary"
      />
      <ActionRow
        icon="scale-bathroom"
        title={d.exportWeights}
        description={d.exportHint}
        onPress={exportWeights}
        testID="data-export-weights"
      />
      <ActionRow
        icon="content-save-outline"
        title={d.backup}
        description={d.backupHint}
        onPress={backup}
        testID="data-backup"
      />
      <ActionRow
        icon="backup-restore"
        title={d.restore}
        description={d.restoreHint}
        onPress={pickBackup}
        testID="data-restore"
      />
      <ActionRow
        icon="delete-forever-outline"
        title={d.deleteAll}
        description={d.deleteHint}
        onPress={() => {
          setError(null);
          setPending({ kind: 'delete' });
        }}
        testID="data-delete"
      />
      {error ? <Banner message={error} tone="danger" testID="data-error" /> : null}
      {pending ? (
        <View
          style={[styles.confirm, { borderColor: colors.danger }]}
          accessibilityRole="alert"
          testID="data-confirm">
          <Text style={[styles.confirmTitle, { color: colors.text }]}>
            {pending.kind === 'restore' ? d.restoreConfirmTitle : d.deleteConfirmTitle}
          </Text>
          <Text style={[styles.hint, { color: colors.text }]}>
            {pending.kind === 'restore'
              ? d.restoreSummary(
                  formatLongDate(localIsoDate(new Date(pending.backup.exportedAt))),
                  pending.backup.data.log.length,
                  pending.backup.data.weights.length,
                )
              : d.deleteConfirmText}
          </Text>
          <Button
            label={pending.kind === 'restore' ? d.restoreConfirm : d.deleteConfirm}
            variant="danger"
            onPress={confirm}
            testID="data-confirm-yes"
          />
          <Button
            label={d.cancel}
            variant="ghost"
            onPress={() => setPending(null)}
            testID="data-confirm-cancel"
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.small },
  confirm: {
    gap: spacing.one,
    padding: spacing.two,
    borderWidth: 1,
    borderRadius: spacing.two,
  },
  confirmTitle: { fontSize: fontSize.body, fontWeight: '700' },
});
