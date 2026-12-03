/**
 * @jest-environment node
 */
import type { ScannedItem } from '@/server/contract';

import {
  ExpectedCsvError,
  formatRun,
  parseExpectedCsv,
  parseModels,
  percentile,
  photoKey,
  reportMarkdown,
  scorePhoto,
  splitCsvLine,
  summarize,
  tacoLookup,
  type ExpectedPhoto,
  type PhotoRun,
} from '../core';

/** Dois itens da TACO 4ª ed. (kcal por 100 g da tabela). */
const tacoKcal = tacoLookup([
  { number: 3, name: 'Arroz, tipo 1, cozido', per100: { energy_kcal: 128 } },
  { number: 561, name: 'Feijão, carioca, cozido', per100: { energy_kcal: 76 } },
]);

function item(namePt: string, matchName: string, amount: number, kcal: number): ScannedItem {
  return {
    id: namePt,
    namePt,
    nameEn: namePt,
    amount,
    unit: 'g',
    portionDescription: '',
    confidence: 'alta',
    preparation: 'cozido',
    match: { source: 'taco', foodId: `taco:${namePt}`, name: matchName, score: 1 },
    alternatives: [],
    per100: { energy_kcal: (kcal / amount) * 100 },
    nutrients: { energy_kcal: kcal },
  };
}

const ok = (photo: string, model: string, latencyMs: number, items: ScannedItem[], cost = 0.015) =>
  ({
    ok: true,
    photo,
    model,
    servedModel: model,
    latencyMs,
    imageBytes: 180_000,
    usage: { inputTokens: 3000, outputTokens: 800, costUsd: cost },
    isFood: items.length > 0,
    notes: [],
    items,
  }) satisfies PhotoRun;

describe('gabarito (eval/expected.csv)', () => {
  it('aspas protegem o separador', () => {
    expect(splitCsvLine('a.jpg;"Arroz; feijão";150', ';')).toEqual([
      'a.jpg',
      'Arroz; feijão',
      '150',
    ]);
    expect(splitCsvLine('a.jpg,"Pão ""francês""",50', ',')).toEqual([
      'a.jpg',
      'Pão "francês"',
      '50',
    ]);
  });

  it('kcal pela TACO × gramas ou informadas; agrupa por foto; comentários e BOM', () => {
    const csv = [
      '\uFEFF# gabarito de teste',
      'Foto;Alimento;Gramas;TACO;kcal',
      'prato.jpg;Arroz branco;150;3;',
      'prato.jpg;Feijão carioca;100,5;feijao carioca cozido;',
      '',
      'lanche.JPG;Barra de cereal (rótulo);25;;98',
    ].join('\r\n');
    const photos = parseExpectedCsv(csv, tacoKcal);
    expect(photos.map((p) => p.photo)).toEqual(['prato.jpg', 'lanche.JPG']);
    const [prato, lanche] = photos as [ExpectedPhoto, ExpectedPhoto];
    // 150 g × 128/100 = 192; 100,5 g × 76/100 = 76,38
    expect(prato.items.map((i) => i.kcal)).toEqual([192, 76.38]);
    expect(prato.kcal).toBeCloseTo(268.38, 9);
    expect(lanche).toMatchObject({ kcal: 98, items: [{ amount: 25, line: 6 }] });
  });

  it('separador vírgula vem do cabeçalho', () => {
    const photos = parseExpectedCsv('foto,alimento,gramas,taco\na.jpg,Arroz,150.5,3', tacoKcal);
    expect(photos[0]?.kcal).toBeCloseTo(192.64, 9);
  });

  it('lista todos os problemas com o número da linha', () => {
    const csv = [
      'foto;alimento;gramas;taco;kcal',
      ';Arroz;150;3;',
      'a.jpg;;150;3;',
      'a.jpg;Arroz;zero;3;',
      'a.jpg;Arroz;150;9999;',
      'a.jpg;Arroz;150;;',
      'a.jpg;Arroz;150;;muitas',
    ].join('\n');
    let error: unknown;
    try {
      parseExpectedCsv(csv, tacoKcal);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ExpectedCsvError);
    expect((error as ExpectedCsvError).problems).toEqual([
      'linha 2: falta o nome da foto',
      'linha 3: falta o alimento',
      'linha 4: gramas inválidas ("zero")',
      'linha 5: "9999" não está na TACO (use o número ou o nome exato)',
      'linha 6: preencha "taco" (número ou nome na TACO) ou "kcal"',
      'linha 7: kcal inválidas ("muitas")',
    ]);
  });

  it('sem cabeçalho ou sem colunas obrigatórias', () => {
    expect(() => parseExpectedCsv('# só comentário\n', tacoKcal)).toThrow(/arquivo vazio/);
    expect(() => parseExpectedCsv('foto;nome;peso\na.jpg;x;1', tacoKcal)).toThrow(
      /falta a coluna "alimento"[\s\S]*falta a coluna "gramas"/,
    );
  });
});

describe('comparação e resumo', () => {
  const gabarito = parseExpectedCsv(
    'foto;alimento;gramas;taco\nprato.jpg;Arroz branco;150;3\nprato.jpg;Feijão carioca;100;561',
    tacoKcal,
  );
  const expected = new Map(gabarito.map((g) => [photoKey(g.photo), g]));
  const prato = gabarito[0] as ExpectedPhoto; // 192 + 76 = 268 kcal

  it('erro de kcal e itens reconhecidos por palavra de alimento (nome ou base casada)', () => {
    const run = ok('PRATO.jpg', 'claude-sonnet-5-5', 6000, [
      item('Arroz cozido', 'Arroz, tipo 1, cozido', 160, 204.8),
      item('Caldo', 'Feijão, carioca, cozido', 120, 91.2),
      item('Salada verde', 'Alface, crespa, crua', 40, 4.4),
    ]);
    const score = scorePhoto(run, prato);
    expect(score.kcal).toBeCloseTo(300.4, 9);
    expect(score.errorPct).toBeCloseTo(((300.4 - 268) / 268) * 100, 9);
    expect(score).toMatchObject({ items: 3, expectedItems: 2, recognized: 2 });
  });

  it('um item do scanner não conta duas vezes', () => {
    const run = ok('prato.jpg', 'm', 1, [
      item('Arroz e feijão', 'Arroz, tipo 1, cozido', 250, 268),
    ]);
    expect(scorePhoto(run, prato).recognized).toBe(1);
  });

  it('percentil pelo posto mais próximo', () => {
    expect(percentile([], 0.5)).toBeNull();
    expect(percentile([9, 1, 5], 0.5)).toBe(5);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBe(9);
    expect(percentile([4], 0.9)).toBe(4);
  });

  const runs: PhotoRun[] = [
    ok('prato.jpg', 'claude-sonnet-5-5', 6000, [
      item('Arroz', 'Arroz, tipo 1, cozido', 150, 192),
      item('Feijão', 'Feijão, carioca, cozido', 130, 98.8),
    ]),
    {
      ok: false,
      photo: 'outra.jpg',
      model: 'claude-sonnet-5-5',
      latencyMs: 30_000,
      error: 'timeout',
    },
    {
      ...ok(
        'prato.jpg',
        'claude-haiku-5-5',
        3000,
        [item('Arroz', 'Arroz, tipo 1, cozido', 100, 128)],
        0.001,
      ),
      servedModel: 'claude-haiku-5-5',
    },
    ok('outra.jpg', 'claude-haiku-5-5', 2500, [], 0.0008),
  ];

  it('resumo por modelo: erro médio, viés, latência (com falhas), custo', () => {
    const sonnet = summarize('claude-sonnet-5-5', runs, expected);
    // 290,8 vs 268 → +8,507…%
    expect(sonnet).toMatchObject({
      runs: 2,
      ok: 1,
      failures: { timeout: 1 },
      scored: 1,
      recognized: 2,
      expectedItems: 2,
      medianLatencyMs: 6000,
      p90LatencyMs: 30_000,
      under10s: 0.5,
      totalCostUsd: 0.015,
      servedModels: ['claude-sonnet-5-5'],
    });
    expect(sonnet.kcalMape).toBeCloseTo(((290.8 - 268) / 268) * 100, 9);
    expect(sonnet.kcalBias).toBeCloseTo(sonnet.kcalMape ?? 0, 9);

    const haiku = summarize('claude-haiku-5-5', runs, expected);
    // 128 vs 268 → −52,2%; "outra.jpg" não tem gabarito
    expect(haiku).toMatchObject({ ok: 2, scored: 1, recognized: 1, under10s: 1 });
    expect(haiku.kcalBias).toBeCloseTo(((128 - 268) / 268) * 100, 9);
    expect(haiku.kcalMape).toBeCloseTo(((268 - 128) / 268) * 100, 9);
    expect(haiku.meanCostUsd).toBeCloseTo(0.0009, 12);
  });

  it('relatório em Markdown e bloco por foto', () => {
    const summaries = ['claude-sonnet-5-5', 'claude-haiku-5-5'].map((m) =>
      summarize(m, runs, expected),
    );
    const md = reportMarkdown({
      date: '2026-12-03',
      promptVersion: 'v1',
      photos: ['outra.jpg', 'prato.jpg'],
      summaries,
      runs,
      expected,
    });
    expect(md).toContain('### eval:scan — 2026-12-03 · prompt v1 · 2 foto(s)');
    expect(md).toContain(
      '| claude-sonnet-5-5 | 1/2 | 8,5% | +8,5% | 2/2 | 6,0 s | 30,0 s | 50% | US$ 0,0150 | US$ 0,0150 |',
    );
    expect(md).toContain('- claude-sonnet-5-5: falhas timeout × 1.');
    expect(md).toContain('| outra.jpg | — | falhou (timeout) | 0 kcal |');
    expect(md).toContain('| prato.jpg | 268 kcal | 291 kcal (+8,5%) | 128 kcal (−52,2%) |');

    const block = formatRun(runs[0] as PhotoRun, prato);
    expect(block).toContain('• Arroz — 150 g — TACO: Arroz, tipo 1, cozido — 192 kcal (alta)');
    expect(block).toContain(
      'Total 291 kcal · gabarito 268 kcal (+8,5%) · itens 2 (gabarito 2, reconhecidos 2/2)',
    );
    expect(formatRun(runs[1] as PhotoRun, undefined)).toBe(
      'outra.jpg · claude-sonnet-5-5 · 30,0 s · FALHOU (timeout)',
    );
    expect(formatRun(runs[3] as PhotoRun, undefined)).toContain('(sem comida na foto)');
  });

  it('modelos por apelido ou ID; desconhecido é erro', () => {
    const allowed = ['claude-sonnet-5-5', 'claude-haiku-5-5'] as const;
    expect(parseModels(undefined, allowed)).toEqual([...allowed]);
    expect(parseModels('haiku, sonnet,haiku', allowed)).toEqual([
      'claude-haiku-5-5',
      'claude-sonnet-5-5',
    ]);
    expect(parseModels('claude-sonnet-5-5', allowed)).toEqual(['claude-sonnet-5-5']);
    expect(() => parseModels('opus', allowed)).toThrow(/Modelo desconhecido: "opus"/);
  });
});
