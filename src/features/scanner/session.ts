/**
 * Sessão do scanner: o pedido em andamento, o resultado e os itens em revisão. Uma sessão por
 * vez; um pedido antigo que volte depois de outro começar é ignorado.
 */
import { create } from 'zustand';

import type { Meal } from '@/core/meals';
import type { IsoDate } from '@/core/types';
import { notifyDbChanged } from '@/db/live';
import { deleteQueued } from '@/db/repositories/scan-queue';
import type { FoodRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

import {
  analyzeRemote,
  localTimeIso,
  type AnalyzeBody,
  type AnalyzeClientOptions,
  type AnalyzeOutcome,
  type ClientErrorCode,
} from './api';
import {
  multiplyAmount,
  reviewItemFromFood,
  reviewItemsFrom,
  setAmount,
  stepAmount,
  swapChoice,
  type ReviewItem,
} from './review';
import { getDeviceId, recordScanError, recordScanResult, type ScanMode } from './save';

export type ScanInputDraft =
  | {
      mode: 'photo';
      image: { data: string; mediaType: 'image/jpeg' };
      /** Foto já reduzida, para mostrar durante a análise. */
      previewUri: string;
      /** Tamanho da foto reduzida (guardado na fila para analisar depois). */
      width?: number;
      height?: number;
      /** Veio da fila de fotos: sai da fila só quando a análise der certo. */
      queueId?: string;
    }
  | { mode: 'text'; text: string };

export type ScanPhase = 'idle' | 'analyzing' | 'done' | 'error';

export interface ScanSession {
  phase: ScanPhase;
  attempt: number;
  input: ScanInputDraft | null;
  date: IsoDate | null;
  meal: Meal | null;
  scanId: string | null;
  isFood: boolean;
  notes: string[];
  items: ReviewItem[];
  error: { code: ClientErrorCode; message: string } | null;
  /** O modo automático já salvou esta análise (não salva de novo ao abrir "Revisar"). */
  autoDone: boolean;
}

interface ScanActions {
  setMeal: (meal: Meal) => void;
  step: (key: string, delta: number) => void;
  setItemAmount: (key: string, amount: number) => void;
  multiply: (key: string, factor: number) => void;
  swap: (key: string, foodId: string) => void;
  remove: (key: string) => void;
  addFood: (food: FoodRow, key: string) => void;
  markAutoDone: () => void;
  reset: () => void;
}

const initial: ScanSession = {
  phase: 'idle',
  attempt: 0,
  input: null,
  date: null,
  meal: null,
  scanId: null,
  isFood: false,
  notes: [],
  items: [],
  error: null,
  autoDone: false,
};

export const useScanSession = create<ScanSession & ScanActions>((set) => {
  const updateItem = (key: string, change: (item: ReviewItem) => ReviewItem) =>
    set((s) => ({ items: s.items.map((it) => (it.key === key ? change(it) : it)) }));
  return {
    ...initial,
    setMeal: (meal) => set({ meal }),
    step: (key, delta) => updateItem(key, (it) => stepAmount(it, delta)),
    setItemAmount: (key, amount) => updateItem(key, (it) => setAmount(it, amount)),
    multiply: (key, factor) => updateItem(key, (it) => multiplyAmount(it, factor)),
    swap: (key, foodId) => updateItem(key, (it) => swapChoice(it, foodId)),
    remove: (key) => set((s) => ({ items: s.items.filter((it) => it.key !== key) })),
    addFood: (food, key) => set((s) => ({ items: [...s.items, reviewItemFromFood(food, key)] })),
    markAutoDone: () => set({ autoDone: true }),
    reset: () => set({ ...initial }),
  };
});

export interface RunScanDeps {
  analyze?: (body: AnalyzeBody, options: AnalyzeClientOptions) => Promise<AnalyzeOutcome>;
  now?: () => Date;
}

/**
 * Começa (ou repete) uma análise: marca "analisando", chama o servidor, registra o custo em
 * `scans` e prepara os itens da revisão. Não lança: falhas viram `phase: 'error'`.
 */
export async function runScan(
  db: AppDb,
  input: ScanInputDraft,
  target: { date: IsoDate; meal: Meal },
  deps: RunScanDeps = {},
): Promise<void> {
  const analyze = deps.analyze ?? analyzeRemote;
  const now = deps.now ?? (() => new Date());
  const attempt = useScanSession.getState().attempt + 1;
  useScanSession.setState({
    ...initial,
    phase: 'analyzing',
    attempt,
    input,
    date: target.date,
    meal: target.meal,
  });

  const started = now().getTime();
  const body: AnalyzeBody =
    input.mode === 'photo'
      ? { mode: 'photo', image: input.image, localTime: localTimeIso(now()) }
      : { mode: 'text', text: input.text, localTime: localTimeIso(now()) };
  let outcome: AnalyzeOutcome;
  try {
    outcome = await analyze(body, { deviceId: getDeviceId(db) });
  } catch {
    outcome = { ok: false, code: 'offline', message: t.scanner.clientErrors.offline };
  }
  // O custo fica registrado mesmo se outra análise começou enquanto esta corria (D-086).
  const latencyMs = now().getTime() - started;
  const mode: ScanMode = input.mode;
  if (outcome.ok) recordScanResult(db, mode, outcome.data, latencyMs);
  else recordScanError(db, mode, outcome.code, latencyMs);
  // Foto da fila analisada: não precisa mais esperar (falhou → continua na fila).
  if (outcome.ok && input.mode === 'photo' && input.queueId) deleteQueued(db, input.queueId);
  notifyDbChanged();
  // ...mas o resultado antigo não substitui o da análise atual.
  if (useScanSession.getState().attempt !== attempt) return;

  if (outcome.ok) {
    useScanSession.setState({
      phase: 'done',
      scanId: outcome.data.scanId,
      isFood: outcome.data.isFood,
      notes: outcome.data.notes,
      items: reviewItemsFrom(outcome.data),
    });
  } else {
    useScanSession.setState({
      phase: 'error',
      error: { code: outcome.code, message: outcome.message },
    });
  }
}
