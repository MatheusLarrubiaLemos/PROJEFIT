/**
 * Schemas do scanner (PLANO §7.2 e §7.4), com zod. Os da IA (MealAnalysis, LabelExtraction)
 * viram o JSON Schema da saída estruturada: sem mínimo/máximo, tamanho mínimo, oneOf nem
 * recursão (a API não aceita) — as faixas são conferidas depois, aqui no servidor.
 */
import { z } from 'zod';

import { MAX_TEXT_LENGTH } from './contract';

export const Confidence = z.enum(['alta', 'media', 'baixa']);
export const Prep = z.enum([
  'cru',
  'cozido',
  'frito',
  'assado',
  'grelhado',
  'refogado',
  'empanado',
  'ensopado',
  'outro',
  'desconhecido',
]);

export const Per100 = z.object({
  energy_kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
  fiber_g: z.number(),
});

export const AnalysisItemSchema = z.object({
  name_pt: z.string(),
  name_en: z.string(),
  search_terms_pt: z.string(),
  preparation: Prep,
  is_beverage: z.boolean(),
  estimated_amount: z.number(),
  portion_description: z.string(),
  confidence: Confidence,
  estimate_per_100: Per100,
});

export const MealAnalysisSchema = z.object({
  is_food: z.boolean(),
  items: z.array(AnalysisItemSchema),
  meal_type_guess: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'unknown']),
  notes_pt: z.string(),
});

export const LabelExtractionSchema = z.object({
  legible: z.boolean(),
  product_name: z.string(),
  brand: z.string(),
  basis: z.enum(['g', 'ml']),
  serving_size: z.number().nullable(),
  serving_description: z.string(),
  per_100: z.object({
    energy_kcal: z.number(),
    carbs_g: z.number(),
    total_sugars_g: z.number().nullable(),
    added_sugars_g: z.number().nullable(),
    protein_g: z.number(),
    fat_g: z.number(),
    sat_fat_g: z.number().nullable(),
    trans_fat_g: z.number().nullable(),
    fiber_g: z.number().nullable(),
    sodium_mg: z.number().nullable(),
  }),
  other_nutrients: z.array(z.object({ name_pt: z.string(), amount: z.number(), unit: z.string() })),
});

export type AnalysisItem = z.infer<typeof AnalysisItemSchema>;
export type MealAnalysis = z.infer<typeof MealAnalysisSchema>;
export type LabelExtraction = z.infer<typeof LabelExtractionSchema>;

/** Limite da imagem (§7.2): até ~1 MB depois de decodificada. O do texto fica no contrato. */
export const MAX_IMAGE_BYTES = 1_200_000;
export { MAX_TEXT_LENGTH };

export const AnalyzeRequestSchema = z.object({
  mode: z.enum(['photo', 'text', 'label']),
  image: z
    .object({
      data: z.string().min(1),
      mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    })
    .optional(),
  text: z.string().max(MAX_TEXT_LENGTH).optional(),
  localTime: z.iso.datetime({ offset: true }).or(z.iso.datetime({ local: true })),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
