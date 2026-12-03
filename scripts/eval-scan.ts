/**
 * npm run eval:scan — avalia o scanner com fotos de refeições do próprio usuário (PLANO §7.11).
 *
 *   eval/photos/        fotos .jpg, .jpeg, .png ou .webp (fora do git)
 *   eval/expected.csv   gabarito: uma linha por item (formato em eval/README.md)
 *
 * Cada foto é preparada como no app (lado maior ≤ 1280 px, JPEG 0,7, sem EXIF), vai ao modelo e
 * passa pelo mesmo código do servidor (faixas do §7.4, casamento com TACO/USDA do §7.6). Mostra
 * por foto itens, gramas, kcal, latência e custo; no fim, um resumo por modelo em Markdown (para
 * docs/PROGRESSO.md). Os dados completos ficam em eval/results/ (fora do git).
 *
 * Opções: --models sonnet,haiku (padrão: os dois) · --only foto.jpg · --dir eval
 * Precisa de ANTHROPIC_API_KEY no ambiente ou no .env da pasta atual. Cada foto custa centavos.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';

import { TACO } from '@/data/taco';
import { processAnalysis } from '@/server/analyze';
import { analyzeMeal, createAnthropicClient, SCAN_MODELS, ScanError } from '@/server/claude';
import { createTacoIndex } from '@/server/matching';
import { PROMPT_VERSION } from '@/server/prompts';
import { createUsdaSearch } from '@/server/usda';

import {
  formatRun,
  parseExpectedCsv,
  parseModels,
  photoKey,
  reportMarkdown,
  summarize,
  tacoLookup,
  type ExpectedPhoto,
  type PhotoRun,
} from './eval/core';
import { preparePhoto, type PreparedPhoto } from './eval/photo';

const PHOTO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const USAGE = `Uso: npm run eval:scan -- [--models sonnet,haiku] [--only foto.jpg] [--dir eval]

  eval/photos/       fotos das suas refeições (fora do git)
  eval/expected.csv  gabarito: foto;alimento;gramas;taco;kcal (veja eval/README.md)

Precisa de ANTHROPIC_API_KEY (no ambiente ou no .env desta pasta).`;

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const { values } = parseArgs({
    options: {
      models: { type: 'string' },
      only: { type: 'string' },
      dir: { type: 'string', default: 'eval' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }

  let models: (typeof SCAN_MODELS)[number][];
  try {
    models = parseModels(values.models, SCAN_MODELS);
  } catch (error) {
    stop(String((error as Error).message));
  }

  // A chave nunca é impressa: só lida do ambiente (ou do .env da pasta atual).
  if (!process.env.ANTHROPIC_API_KEY && existsSync('.env')) process.loadEnvFile('.env');
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) stop(`Falta ANTHROPIC_API_KEY (no ambiente ou no .env).\n\n${USAGE}`);

  const dir = resolve(values.dir ?? 'eval');
  const photosDir = join(dir, 'photos');
  if (!existsSync(photosDir)) stop(`Crie ${photosDir} e coloque nela as fotos.\n\n${USAGE}`);
  let photos = readdirSync(photosDir)
    .filter((name) => PHOTO_EXTENSIONS.has(extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
  if (values.only) photos = photos.filter((p) => photoKey(p) === photoKey(values.only ?? ''));
  if (photos.length === 0)
    stop(`Nenhuma foto em ${photosDir}${values.only ? ` (${values.only})` : ''}.`);

  const csvPath = join(dir, 'expected.csv');
  const tacoKcal = tacoLookup(TACO.foods);
  let expectedPhotos: ExpectedPhoto[] = [];
  if (existsSync(csvPath)) {
    try {
      expectedPhotos = parseExpectedCsv(readFileSync(csvPath, 'utf8'), tacoKcal);
    } catch (error) {
      stop((error as Error).message);
    }
  } else {
    console.warn(`Sem ${csvPath}: só os resultados, sem comparar (formato em eval/README.md).`);
  }
  const expected = new Map(expectedPhotos.map((g) => [photoKey(g.photo), g]));
  const missing = photos.filter((p) => !expected.has(photoKey(p)));
  if (expectedPhotos.length > 0 && missing.length > 0) {
    console.warn(`Sem gabarito: ${missing.join(', ')}`);
  }
  const orphans = expectedPhotos.filter(
    (g) => !photos.some((p) => photoKey(p) === photoKey(g.photo)),
  );
  if (!values.only && orphans.length > 0) {
    console.warn(`No gabarito, mas sem foto: ${orphans.map((g) => g.photo).join(', ')}`);
  }

  const prepared = new Map<string, PreparedPhoto>();
  for (const photo of photos) {
    try {
      prepared.set(photo, await preparePhoto(join(photosDir, photo)));
    } catch (error) {
      console.warn(`Ignorando ${photo}: ${(error as Error).message}`);
    }
  }

  const client = createAnthropicClient(apiKey);
  const tacoIndex = createTacoIndex();
  const searchUsda = createUsdaSearch(process.env.USDA_API_KEY?.trim());
  const startedAt = new Date();
  const runs: PhotoRun[] = [];

  for (const model of models) {
    console.log(`\n=== ${model} ===\n`);
    for (const [photo, image] of prepared) {
      const started = performance.now();
      const elapsed = () => Math.round(performance.now() - started);
      let run: PhotoRun;
      try {
        const result = await analyzeMeal(
          { mode: 'photo', image: { data: image.base64, mediaType: 'image/jpeg' } },
          { client, model },
        );
        const processed = await processAnalysis(result.analysis, { tacoIndex, searchUsda });
        run = {
          ok: true,
          photo,
          model,
          servedModel: result.model,
          latencyMs: elapsed(),
          imageBytes: image.bytes,
          usage: result.usage,
          ...processed,
        };
      } catch (error) {
        if (error instanceof ScanError && error.kind === 'auth') {
          stop('A API recusou a ANTHROPIC_API_KEY (401/403). Confira a chave.');
        }
        run = {
          ok: false,
          photo,
          model,
          latencyMs: elapsed(),
          error: error instanceof ScanError ? error.kind : 'erro',
        };
      }
      runs.push(run);
      console.log(`${formatRun(run, expected.get(photoKey(photo)))}\n`);
    }
  }

  const photoNames = [...prepared.keys()];
  const summaries = models.map((model) => summarize(model, runs, expected));
  const markdown = reportMarkdown({
    date: startedAt.toISOString().slice(0, 10),
    promptVersion: PROMPT_VERSION,
    photos: photoNames,
    summaries,
    runs,
    expected,
  });
  console.log(`${markdown}\n`);

  const resultsDir = join(dir, 'results');
  mkdirSync(resultsDir, { recursive: true });
  const stamp = startedAt.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  writeFileSync(join(resultsDir, `${stamp}.md`), `${markdown}\n`);
  writeFileSync(
    join(resultsDir, `${stamp}.json`),
    JSON.stringify(
      { startedAt, promptVersion: PROMPT_VERSION, models, photos: photoNames, summaries, runs },
      null,
      2,
    ),
  );
  console.log(`Resultados em ${join(resultsDir, stamp)}.{md,json}`);
}

main().catch((error: unknown) => stop(`eval:scan falhou: ${(error as Error).message ?? error}`));
