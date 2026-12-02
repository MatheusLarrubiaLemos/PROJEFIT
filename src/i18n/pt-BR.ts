/**
 * Textos da interface em português do Brasil (PLANO §1.7).
 * Para trocar o nome do app, altere `appName` aqui e `expo.name` em app.json.
 * Os nomes de domínio (classes de IMC, nutrientes, selos da ANVISA) são indexados pelos códigos de
 * src/core; o `satisfies` garante que nenhum código fique sem texto.
 */
import type { AnvisaNutrient } from '@/core/anvisa';
import type { BmiClass } from '@/core/bmi';
import type { NutrientCode } from '@/core/nutrients';
import type { ActivityLevel } from '@/core/types';

/** Classes de IMC da OMS (§5.1). */
const bmiClasses = {
  thinness_3: 'Magreza grau III',
  thinness_2: 'Magreza grau II',
  thinness_1: 'Magreza grau I',
  normal: 'Peso normal',
  overweight: 'Sobrepeso (pré-obesidade)',
  obesity_1: 'Obesidade grau I',
  obesity_2: 'Obesidade grau II',
  obesity_3: 'Obesidade grau III',
} as const satisfies Record<BmiClass, string>;

/** Níveis de atividade e texto de apoio (§5.2). */
const activityLevels = {
  inactive: {
    label: 'Inativo',
    description: 'Rotina sentada, pouca caminhada, sem exercício regular',
  },
  low_active: {
    label: 'Pouco ativo',
    description:
      'Caminhadas ou atividades leves todos os dias, ou exercício leve algumas vezes por semana',
  },
  active: {
    label: 'Ativo',
    description: 'Exercício moderado na maioria dos dias, ou trabalho em pé/andando',
  },
  very_active: {
    label: 'Muito ativo',
    description: 'Treino intenso diário ou trabalho físico pesado',
  },
} as const satisfies Record<ActivityLevel, { label: string; description: string }>;

/** Nomes dos nutrientes do catálogo (§6.1). */
const nutrients = {
  energy_kcal: 'Energia',
  protein_g: 'Proteína',
  carbs_g: 'Carboidrato',
  fat_g: 'Gordura total',
  fiber_g: 'Fibra',
  sugars_g: 'Açúcares totais',
  added_sugars_g: 'Açúcares adicionados',
  sat_fat_g: 'Gordura saturada',
  trans_fat_g: 'Gordura trans',
  mono_fat_g: 'Gordura monoinsaturada',
  poly_fat_g: 'Gordura poli-insaturada',
  cholesterol_mg: 'Colesterol',
  alcohol_g: 'Álcool',
  water_g: 'Água (nos alimentos)',
  sodium_mg: 'Sódio',
  potassium_mg: 'Potássio',
  calcium_mg: 'Cálcio',
  iron_mg: 'Ferro',
  magnesium_mg: 'Magnésio',
  phosphorus_mg: 'Fósforo',
  zinc_mg: 'Zinco',
  copper_mg: 'Cobre',
  manganese_mg: 'Manganês',
  selenium_ug: 'Selênio',
  iodine_ug: 'Iodo',
  vit_a_rae_ug: 'Vitamina A (RAE)',
  retinol_ug: 'Retinol (vitamina A pré-formada)',
  vit_c_mg: 'Vitamina C',
  vit_d_ug: 'Vitamina D',
  vit_e_mg: 'Vitamina E',
  vit_k_ug: 'Vitamina K',
  thiamin_mg: 'Tiamina (B1)',
  riboflavin_mg: 'Riboflavina (B2)',
  niacin_mg: 'Niacina (B3)',
  vit_b6_mg: 'Vitamina B6',
  folate_dfe_ug: 'Folato (DFE)',
  vit_b12_ug: 'Vitamina B12',
  pantothenic_mg: 'Ácido pantotênico',
  choline_mg: 'Colina',
} as const satisfies Record<NutrientCode, string>;

/** Rotulagem frontal da ANVISA (IN nº 75/2020) e NOVA (§6.7). */
const anvisa = {
  added_sugars: 'ALTO EM AÇÚCAR ADICIONADO',
  saturated_fat: 'ALTO EM GORDURA SATURADA',
  sodium: 'ALTO EM SÓDIO',
} as const satisfies Record<AnvisaNutrient, string>;

export const ptBR = {
  appName: 'ProjeFit',
  tabs: {
    today: 'Hoje',
    progress: 'Progresso',
    scanner: 'Scanner',
    nutrients: 'Nutrientes',
    profile: 'Perfil',
  },
  scannerButton: {
    label: 'Abrir scanner',
    hint: 'Fotografar o prato, ler um código de barras ou um rótulo',
  },
  placeholders: {
    comingSoon: 'Em construção',
    today:
      'Seu diário do dia: calorias, a pizza de macros e as refeições (café da manhã, almoço, jantar e lanches).',
    progress: 'Seu peso ao longo do tempo, com tendência, meta, IMC e previsão.',
    nutrients: 'Todos os nutrientes do dia e da semana, com a porcentagem das metas.',
    profile: 'Seus dados, metas, preferências e a tela de fontes e metodologia.',
    scanner: 'Aqui ficará a câmera: Prato (IA), Código de barras e Rótulo.',
  },
  disclaimer:
    'As recomendações são estimativas baseadas em referências populacionais e não substituem nutricionista ou médico.',
  common: {
    close: 'Fechar',
  },
  database: {
    preparing: 'Preparando a tabela de alimentos…',
    error: 'Não foi possível abrir os dados do aparelho.',
    retry: 'Tentar de novo',
  },
  dev: {
    title: 'Desenvolvimento',
    hint: 'Visível só no modo de desenvolvimento.',
    counts: (foods: number, weights: number, logs: number) =>
      `${foods} alimentos · ${weights} pesagens · ${logs} itens no diário`,
    generate: 'Gerar 60 dias de exemplo',
    clear: 'Apagar dados de exemplo',
    generated: (weights: number, logs: number) =>
      `Gerados ${weights} pesagens e ${logs} itens no diário.`,
    cleared: 'Dados de exemplo apagados.',
    searchLabel: 'Testar a busca de alimentos',
    searchPlaceholder: 'ex.: arroz cozido',
    noResults: 'Nenhum alimento encontrado.',
    searchResult: (name: string, kcal: number | undefined, source: string) =>
      `${name} — ${kcal ?? '?'} kcal/100 g (${source.toUpperCase()})`,
  },
  bmiClasses,
  activityLevels,
  nutrients,
  anvisa,
  ultraProcessed: 'Ultraprocessado',
} as const;

export type Strings = typeof ptBR;
