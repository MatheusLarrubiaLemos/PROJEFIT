import { listScans } from '@/db/repositories/scans';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';
import type { LabelExtraction, LabelResponse } from '@/server/contract';
import rotulo from '@/server/__tests__/fixtures/ai-rotulo-leite-condensado.json';

import type { LabelBody, LabelOutcome } from '../api';
import { runLabelScan, useLabelSession, type LabelInputDraft } from '../label-session';

const LABEL = rotulo as LabelExtraction;
const input: LabelInputDraft = {
  image: { data: '/9j/4AAQ', mediaType: 'image/jpeg' },
  previewUri: 'file:///cache/rotulo.jpg',
  barcode: '7890000000000',
};

function response(label: LabelExtraction = LABEL): LabelResponse {
  return {
    scanId: 'scan-rotulo',
    label,
    warnings: [],
    model: 'claude-sonnet-5-5',
    promptVersion: 'teste',
    latencyMs: 3000,
    usage: { inputTokens: 2500, outputTokens: 400, costUsd: 0.011 },
  };
}

/** Relógio que anda 1,2 s a cada leitura. */
function clock() {
  let ms = Date.parse('2026-12-03T12:00:00Z');
  return () => {
    const now = new Date(ms);
    ms += 1200;
    return now;
  };
}

describe('sessão do rótulo (§7.9, respostas simuladas)', () => {
  let db: AppDb;
  beforeEach(async () => {
    db = await createTestDb();
    useLabelSession.getState().reset();
  });

  it('lido: guarda o rótulo e registra o custo', async () => {
    const analyze = jest.fn(async (_body: LabelBody): Promise<LabelOutcome> => ({
      ok: true,
      data: response(),
    }));
    await runLabelScan(db, input, { analyze, now: clock() });
    expect(analyze.mock.calls[0][0]).toMatchObject({ mode: 'label', image: input.image });
    expect(useLabelSession.getState()).toMatchObject({
      phase: 'done',
      attempt: 1,
      input,
      label: LABEL,
      error: null,
    });
    expect(listScans(db)[0]).toMatchObject({
      id: 'scan-rotulo',
      mode: 'label',
      status: 'ok',
      latencyMs: 1200,
      costUsd: 0.011,
    });
  });

  it('ilegível conta como "nada aproveitável"; erro e falta de rede ficam registrados', async () => {
    await runLabelScan(db, input, {
      analyze: async () => ({
        ok: true,
        data: response({ ...LABEL, legible: false }),
      }),
    });
    expect(listScans(db)[0]).toMatchObject({ status: 'not_food' });

    await runLabelScan(db, input, {
      analyze: async () => ({
        ok: false,
        code: 'ai_not_configured',
        message: t.scanner.errors.ai_not_configured,
      }),
    });
    expect(useLabelSession.getState()).toMatchObject({
      phase: 'error',
      error: { code: 'ai_not_configured', message: t.scanner.errors.ai_not_configured },
    });

    await runLabelScan(db, input, {
      analyze: async () => {
        throw new TypeError('Network request failed');
      },
    });
    expect(useLabelSession.getState().error).toEqual({
      code: 'offline',
      message: t.scanner.clientErrors.offline,
    });
    expect(listScans(db).map((s) => [s.status, s.error])).toEqual(
      expect.arrayContaining([
        ['error', 'ai_not_configured'],
        ['error', 'offline'],
      ]),
    );
  });

  it('resposta atrasada de uma leitura antiga não apaga a nova', async () => {
    let releaseOld: (outcome: LabelOutcome) => void = () => {};
    const old = runLabelScan(db, input, {
      analyze: () => new Promise<LabelOutcome>((resolve) => (releaseOld = resolve)),
    });
    await runLabelScan(
      db,
      { ...input, barcode: null },
      {
        analyze: async () => ({ ok: true, data: response() }),
      },
    );
    releaseOld({ ok: false, code: 'timeout', message: 'antiga' });
    await old;
    expect(useLabelSession.getState()).toMatchObject({
      phase: 'done',
      attempt: 2,
      input: { barcode: null },
    });
    // o custo da antiga fica registrado mesmo assim
    expect(listScans(db)).toHaveLength(2);
  });
});
