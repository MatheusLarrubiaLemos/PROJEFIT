/**
 * Contrato do POST /api/analyze (PLANO §7.2), compartilhado com o app. Só zod e tipos: nada de
 * chave nem SDK aqui (o app importa este arquivo para conferir a resposta).
 *
 * Extensões ao §7.2 (D-083): as alternativas trazem `per100` (a troca na revisão é instantânea,
 * sem nova chamada), cada item traz `nameEn` (vai para `foods.name_en`) e a resposta traz a
 * `promptVersion` usada (comparação no eval:scan).
 */
import { z } from 'zod';

import { MEALS } from '@/core/meals';
import { NUTRIENT_CODES } from '@/core/nutrients';

export const APP_TOKEN_HEADER = 'x-app-token';
/** Descrição em texto: até 500 caracteres (§7.2). */
export const MAX_TEXT_LENGTH = 500;
export const DEVICE_ID_HEADER = 'x-device-id';

const NutrientMapSchema = z.partialRecord(z.enum(NUTRIENT_CODES), z.number());

export const MatchSourceSchema = z.enum(['taco', 'usda', 'ai']);

export const MatchRefSchema = z.object({
  source: MatchSourceSchema,
  foodId: z.string(),
  name: z.string(),
  score: z.number(),
});

export const AlternativeSchema = MatchRefSchema.extend({ per100: NutrientMapSchema });

export const ScannedItemSchema = z.object({
  id: z.string(),
  namePt: z.string(),
  nameEn: z.string(),
  amount: z.number(),
  unit: z.enum(['g', 'ml']),
  portionDescription: z.string(),
  confidence: z.enum(['alta', 'media', 'baixa']),
  preparation: z.string(),
  match: MatchRefSchema,
  alternatives: z.array(AlternativeSchema),
  per100: NutrientMapSchema,
  nutrients: NutrientMapSchema,
});

export const AnalyzeResponseSchema = z.object({
  scanId: z.string(),
  isFood: z.boolean(),
  suggestedMeal: z.enum(MEALS),
  notes: z.array(z.string()),
  items: z.array(ScannedItemSchema),
  model: z.string(),
  promptVersion: z.string(),
  latencyMs: z.number(),
  usage: z.object({
    inputTokens: z.number(),
    outputTokens: z.number(),
    costUsd: z.number().nullable(),
  }),
});

export const ERROR_CODES = [
  'invalid_request',
  'unsupported_mode',
  'invalid_image',
  'unauthorized',
  'too_large',
  'rate_limited',
  'ai_not_configured',
  'ai_refused',
  'ai_invalid',
  'ai_busy',
  'ai_error',
  'timeout',
] as const;
export type AnalyzeErrorCode = (typeof ERROR_CODES)[number];

export const AnalyzeErrorSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES), messagePt: z.string() }),
});

export type MatchRef = z.infer<typeof MatchRefSchema>;
export type Alternative = z.infer<typeof AlternativeSchema>;
export type ScannedItem = z.infer<typeof ScannedItemSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
export type AnalyzeError = z.infer<typeof AnalyzeErrorSchema>;
