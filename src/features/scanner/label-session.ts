/**
 * Sessão da leitura de rótulo (§7.9): a foto enviada, o resultado e o código de barras que levou
 * até ela (quando veio de "produto não encontrado"). Uma leitura por vez; resposta de uma leitura
 * antiga que volte depois de outra começar é ignorada (o custo fica registrado mesmo assim).
 */
import { create } from 'zustand';

import { notifyDbChanged } from '@/db/live';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';
import type { LabelExtraction } from '@/server/contract';

import {
  analyzeLabelRemote,
  localTimeIso,
  type AnalyzeClientOptions,
  type ClientErrorCode,
  type LabelBody,
  type LabelOutcome,
} from './api';
import { getDeviceId, recordLabelScan, recordScanError } from './save';

export interface LabelInputDraft {
  image: { data: string; mediaType: 'image/jpeg' };
  /** Foto já reduzida, para mostrar durante a leitura. */
  previewUri: string;
  barcode: string | null;
}

export interface LabelSession {
  phase: 'idle' | 'analyzing' | 'done' | 'error';
  attempt: number;
  input: LabelInputDraft | null;
  label: LabelExtraction | null;
  error: { code: ClientErrorCode; message: string } | null;
}

const initial: LabelSession = {
  phase: 'idle',
  attempt: 0,
  input: null,
  label: null,
  error: null,
};

export const useLabelSession = create<LabelSession & { reset: () => void }>((set) => ({
  ...initial,
  reset: () => set({ ...initial }),
}));

export interface RunLabelDeps {
  analyze?: (body: LabelBody, options: AnalyzeClientOptions) => Promise<LabelOutcome>;
  now?: () => Date;
}

/** Envia a foto do rótulo e guarda o resultado na sessão. Não lança. */
export async function runLabelScan(
  db: AppDb,
  input: LabelInputDraft,
  deps: RunLabelDeps = {},
): Promise<void> {
  const analyze = deps.analyze ?? analyzeLabelRemote;
  const now = deps.now ?? (() => new Date());
  const attempt = useLabelSession.getState().attempt + 1;
  useLabelSession.setState({ ...initial, phase: 'analyzing', attempt, input });

  const startedAt = now();
  let outcome: LabelOutcome;
  try {
    outcome = await analyze(
      { mode: 'label', image: input.image, localTime: localTimeIso(startedAt) },
      { deviceId: getDeviceId(db) },
    );
  } catch {
    outcome = { ok: false, code: 'offline', message: t.scanner.clientErrors.offline };
  }
  const latencyMs = now().getTime() - startedAt.getTime();
  if (outcome.ok) recordLabelScan(db, outcome.data, latencyMs);
  else recordScanError(db, 'label', outcome.code, latencyMs);
  notifyDbChanged();
  if (useLabelSession.getState().attempt !== attempt) return;

  if (outcome.ok) {
    // Os avisos do servidor (conferência de kcal) não são guardados: o formulário refaz a mesma
    // conta ao vivo, acompanhando as correções (D-097).
    useLabelSession.setState({ phase: 'done', label: outcome.data.label });
  } else {
    useLabelSession.setState({
      phase: 'error',
      error: { code: outcome.code, message: outcome.message },
    });
  }
}
