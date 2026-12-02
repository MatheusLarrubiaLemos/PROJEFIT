/**
 * TACO 4ª edição embutida (gerada por scripts/build-taco.ts a partir do arquivo oficial).
 * Fonte: NEPA/UNICAMP — reprodução permitida citando a fonte (docs/FONTES.md).
 */
import type { NutrientMap } from '@/core/nutrients';

import tacoJson from './taco.json';

export interface TacoFoodData {
  number: number;
  name: string;
  category: string;
  per100: NutrientMap;
}

export interface TacoData {
  meta: {
    source: { title: string; publisher: string; year: number; xlsxUrl: string; pdfUrl: string };
    dataVersion: string;
    foodCount: number;
  };
  foods: TacoFoodData[];
}

export const TACO: TacoData = tacoJson;

export function tacoFoodId(number: number): string {
  return `taco:${number}`;
}
