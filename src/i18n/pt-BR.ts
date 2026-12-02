/**
 * Textos da interface em português do Brasil (PLANO §1.7).
 * Para trocar o nome do app, altere `appName` aqui e `expo.name` em app.json.
 * Os nomes de domínio (classes de IMC, nutrientes, selos da ANVISA) são indexados pelos códigos de
 * src/core; o `satisfies` garante que nenhum código fique sem texto.
 */
import type { AnvisaNutrient } from '@/core/anvisa';
import type { BmiClass } from '@/core/bmi';
import type { NutrientCode } from '@/core/nutrients';
import type { MacroWarning } from '@/core/targets';
import type { ActivityLevel, MacroPreset } from '@/core/types';

/** "1 pesagem", "2 pesagens". */
export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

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

/** Nome curto da classe para frases (§5.1: banner "… (IMC 27,8 — Sobrepeso)"). */
const bmiClassesShort = {
  ...bmiClasses,
  overweight: 'Sobrepeso',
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

/** Avisos da divisão de macros personalizada (§5.4). */
const macroWarnings = {
  protein_outside_amdr: 'Proteína fora da faixa recomendada (10% a 35% da energia).',
  carbs_outside_amdr: 'Carboidrato fora da faixa recomendada (45% a 65% da energia).',
  fat_outside_amdr: 'Gordura fora da faixa recomendada (20% a 35% da energia).',
  fat_above_who: 'Gordura acima de 30% da energia (limite da OMS).',
} as const satisfies Record<MacroWarning, string>;

const macroPresets = {
  balanced: 'Equilibrado',
  high_protein: 'Mais proteína',
  high_carb: 'Mais carboidrato',
  custom: 'Personalizado',
} as const satisfies Record<MacroPreset, string>;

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
      `${plural(foods, 'alimento', 'alimentos')} · ${plural(weights, 'pesagem', 'pesagens')} · ${plural(logs, 'item', 'itens')} no diário`,
    generate: 'Gerar 60 dias de exemplo',
    clear: 'Apagar dados de exemplo',
    generated: (weights: number, logs: number) =>
      `Gerados: ${plural(weights, 'pesagem', 'pesagens')} e ${plural(logs, 'item', 'itens')} no diário.`,
    cleared: 'Dados de exemplo apagados.',
    searchLabel: 'Testar a busca de alimentos',
    searchPlaceholder: 'ex.: arroz cozido',
    noResults: 'Nenhum alimento encontrado.',
    searchResult: (name: string, kcal: number | undefined, source: string) =>
      `${name} — ${kcal ?? '?'} kcal/100 g (${source.toUpperCase()})`,
  },
  bmiClasses,
  bmiClassesShort,
  activityLevels,
  nutrients,
  anvisa,
  ultraProcessed: 'Ultraprocessado',
  macroWarnings,
  macroPresets,
  macros: { protein: 'Proteína', carbs: 'Carboidrato', fat: 'Gordura', alcohol: 'Álcool' },
  sex: { male: 'Homem', female: 'Mulher' },
  bmi: {
    title: 'Seu IMC (OMS)',
    you: (value: string) => `Você: ${value}`,
    value: (value: string) => `IMC ${value}`,
    scaleA11y: (value: string, label: string) =>
      `Escala de IMC da Organização Mundial da Saúde. Seu IMC é ${value}: ${label}.`,
    /** Nomes dos grupos embaixo da escala (os limites numéricos vêm de src/core/bmi). */
    groups: {
      thinness: 'Magreza',
      normal: 'Normal',
      overweight: 'Sobrepeso',
      obesity: 'Obesidade',
    },
    aboveBanner: (value: string, label: string) =>
      `Pela classificação da OMS, você está acima do peso (IMC ${value} — ${label}).`,
    healthyRange: (min: string, max: string) =>
      `Faixa de peso saudável para a sua altura: ${min} a ${max}.`,
    gapAbove: (kg: string) => `Você está ${kg} acima do limite da faixa saudável.`,
    gapBelow: (kg: string) => `Faltam ${kg} para entrar na faixa saudável.`,
    within: 'Você está dentro da faixa saudável.',
    noteMuscle: 'O IMC não diferencia músculo de gordura.',
    noteElderly:
      'Para pessoas com 60 anos ou mais, o SISVAN/Ministério da Saúde considera adequado o IMC entre 22 e 27. A classificação acima segue a OMS.',
  },
  targets: {
    title: 'Sua meta diária',
    kcalPerDay: 'kcal por dia',
    maintenance: (kcal: string) => `Gasto estimado para manter o peso: ${kcal} por dia.`,
    methods: {
      eer2023: 'EER 2023 (National Academies)',
      mifflin: 'Mifflin-St Jeor',
      override: 'gasto ajustado pelo seu histórico',
    },
    method: (name: string) => `Método: ${name}.`,
    weeklyLoss: (kg: string) => `Perda esperada: cerca de ${kg} por semana.`,
    rateLimited: 'O ritmo foi limitado a 1% do seu peso por semana (proteção do app).',
    deficitCapped: 'O déficit foi limitado a 1.000 kcal por dia (proteção do app).',
    floorApplied: (kcal: string) =>
      `A meta não fica abaixo de ${kcal} por dia (piso de segurança do app).`,
    maintenanceOnly: 'Meta para manter o peso.',
    targetReached:
      'Você chegou ao seu peso-meta: a meta agora é manter. Se quiser, defina uma nova meta no Perfil.',
    pregnant:
      'Durante a gestação ou amamentação o app não calcula déficit. Procure acompanhamento de um nutricionista ou médico.',
    underweight: 'Com IMC abaixo de 18,5, o app não oferece metas de emagrecimento.',
    macrosTitle: 'Macronutrientes da meta',
    macrosA11y: (protein: string, carbs: string, fat: string) =>
      `Distribuição da energia da meta: proteína ${protein} por cento, carboidrato ${carbs} por cento, gordura ${fat} por cento.`,
    proteinFloor:
      'A proteína foi ajustada para o mínimo de 0,8 g por kg do peso de referência; a diferença saiu do carboidrato.',
    limitsTitle: 'Fibras e limites do dia (OMS)',
    fiber: (g: string) => `Fibra: pelo menos ${g}`,
    satFat: (g: string) => `Gordura saturada: menos de ${g}`,
    freeSugars: (g: string, ideal: string) => `Açúcares livres: menos de ${g} (ideal: ${ideal})`,
    trans: (g: string) => `Gordura trans: menos de ${g}`,
    sodium: (mg: string) => `Sódio: menos de ${mg} (= 5 g de sal)`,
    potassium: (mg: string) => `Potássio: ${mg}`,
    water: (ml: string) => `Água (bebidas): ${ml}`,
    microsTitle: 'Principais vitaminas e minerais',
    micro: (name: string, value: string, kind: string) => `${name}: ${value} (${kind})`,
    showFormula: 'Ver a fórmula',
    hideFormula: 'Esconder a fórmula',
    formulaEer: (
      a: string,
      b: string,
      c: string,
      d: string,
      age: string,
      height: string,
      weight: string,
      extra: string,
      result: string,
    ) =>
      `EER = ${a} + (${b} × ${age} anos) + (${c} × ${height} cm) + (${d} × ${weight} kg)${extra} = ${result} kcal`,
    formulaEerTeen: ' + 20',
    formulaMifflin: (bmr: string, factor: string, result: string) =>
      `TMB (Mifflin-St Jeor) = ${bmr} kcal × fator de atividade ${factor} = ${result} kcal`,
    formulaTarget: (maintenance: string, deficit: string, target: string) =>
      `Meta = ${maintenance} − ${deficit} (déficit) ≈ ${target} kcal (arredondada para dezenas)`,
    formulaNote:
      '7.700 kcal ≈ 1 kg é uma aproximação. Pisos de 1.500 (homens) e 1.200 kcal (mulheres), teto de déficit de 1.000 kcal e ritmo de até 1% do peso por semana são proteções do app.',
  },
  onboarding: {
    step: (step: number, total: number) => `Etapa ${step} de ${total}`,
    continue: 'Continuar',
    back: 'Voltar',
    welcome: {
      title: 'Boas-vindas ao ProjeFit',
      body: 'Vamos calcular suas metas diárias com base em referências internacionais (OMS e National Academies). Leva uns 2 minutos.',
      start: 'Começar',
    },
    personal: {
      title: 'Sobre você',
      sexLabel: 'Sexo biológico',
      sexHint:
        'As equações de gasto de energia e as recomendações de vitaminas e minerais são diferentes para homens e mulheres.',
      birthLabel: 'Data de nascimento',
      birthPlaceholder: 'DD/MM/AAAA',
      heightLabel: 'Altura',
      weightLabel: 'Peso atual',
    },
    errors: {
      sexRequired: 'Escolha uma opção.',
      birthInvalid: 'Use o formato DD/MM/AAAA com uma data que exista.',
      birthFuture: 'A data não pode ser no futuro.',
      underAge: 'Este app é para maiores de 18 anos.',
      tooOld: 'Confira a data de nascimento.',
      height: 'Informe a altura em centímetros, entre 120 e 230.',
      weight: 'Informe o peso em kg, entre 30 e 300.',
      targetWeight: 'Informe o peso-meta em kg.',
      targetMin: (kg: string) => `O peso-meta mínimo para a sua altura é ${kg} (IMC 18,5).`,
      targetNotBelow: 'O peso-meta precisa ser menor que o peso atual.',
      choose: 'Escolha uma opção.',
    },
    pregnancy: {
      title: 'Gestação e amamentação',
      question: 'Você está gestante ou amamentando?',
      yes: 'Sim',
      no: 'Não',
      yesNotice:
        'Nesse caso o app só calcula metas para manter o peso. Procure um nutricionista ou médico para orientações específicas.',
    },
    activity: {
      title: 'Nível de atividade',
      hint: 'Escolha o que mais se parece com a sua rotina.',
    },
    goal: {
      title: 'Seu objetivo',
      lose: 'Emagrecer',
      maintain: 'Manter o peso',
      underweight: 'Com IMC abaixo de 18,5, o objetivo "emagrecer" não está disponível.',
      pregnant: 'Durante a gestação ou amamentação, o objetivo é manter o peso.',
      alreadyHealthy:
        'Você já está na faixa saudável. Se quiser emagrecer mesmo assim, o app mantém as proteções de segurança.',
      targetLabel: 'Peso-meta',
      targetHint: (min: string, max: string) =>
        `Faixa saudável para a sua altura: ${min} a ${max}.`,
      lowBmiWarning:
        'Esse peso-meta deixa o IMC abaixo de 20. É permitido, mas vale conversar com um profissional.',
      rateTitle: 'Ritmo de perda',
      rateOption: (kg: string) => `${kg} por semana`,
      recommended: 'recomendado',
      rateHint: 'Só aparecem ritmos de até 1% do seu peso por semana.',
    },
    summary: { title: 'Seu resumo' },
    consent: {
      title: 'Privacidade e consentimento',
      sensitive:
        'Peso, altura, idade e alimentação são dados pessoais sensíveis (LGPD). Por isso pedimos seu consentimento.',
      stays: 'Ficam só neste aparelho: seu perfil, suas pesagens e seu diário.',
      leaves:
        'Saem do aparelho apenas quando você usa o scanner ou a descrição por texto: a foto ou o texto da refeição vai para análise pela API da Anthropic (Claude). Pela documentação da Anthropic, esse conteúdo não é usado para treinar modelos e não fica guardado depois da análise; a exceção é conteúdo sinalizado por violar as políticas de uso, que pode ser mantido por até 2 anos.',
      rights: 'Você pode exportar ou apagar todos os seus dados a qualquer momento, no Perfil.',
      noTracking: 'Sem anúncios, sem rastreadores e sem analytics.',
      agree: 'Li e concordo com o tratamento dos meus dados como descrito acima.',
      finish: 'Concluir e começar',
    },
  },
  profile: {
    dataTitle: 'Seus dados',
    sexLabel: 'Sexo biológico',
    ageLabel: 'Idade',
    age: (years: number) => `${years} anos`,
    heightLabel: 'Altura',
    weightLabel: 'Peso atual',
    activityLabel: 'Atividade',
    goalLabel: 'Objetivo',
    targetLabel: 'Peso-meta',
    rateLabel: 'Ritmo',
    none: '—',
    noWeight:
      'Nenhuma pesagem registrada. Toque em "Editar dados" e informe seu peso atual para ver o IMC e as metas.',
    edit: 'Editar dados',
    editTitle: 'Editar dados',
    save: 'Salvar',
    energyTitle: 'Cálculo do gasto de energia',
    energyEerDesc: 'Padrão. Equações de 2023 baseadas em água duplamente marcada.',
    energyMifflinDesc: 'Alternativa comum em apps; costuma dar valores menores.',
    macrosTitle: 'Distribuição de macros',
    presetDesc: (protein: number, carbs: number, fat: number) =>
      `Proteína ${protein}% · Carboidrato ${carbs}% · Gordura ${fat}%`,
    customProtein: 'Proteína',
    customCarbs: 'Carboidrato',
    customFat: 'Gordura',
    customSum: (sum: string) => `A soma precisa ser 100% (agora: ${sum}%).`,
    applyCustom: 'Usar esta divisão',
  },
} as const;

export type Strings = typeof ptBR;
