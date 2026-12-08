/**
 * Textos da interface em português do Brasil (PLANO §1.7).
 * Para trocar o nome do app, altere `appName` aqui e `expo.name` em app.json.
 * Os nomes de domínio (classes de IMC, nutrientes, selos da ANVISA) são indexados pelos códigos de
 * src/core; o `satisfies` garante que nenhum código fique sem texto.
 */
import type { AnvisaNutrient } from '@/core/anvisa';
import type { BmiClass } from '@/core/bmi';
import type { Meal } from '@/core/meals';
import type { NutrientCode } from '@/core/nutrients';
import type { MacroWarning } from '@/core/targets';
import type { ActivityLevel, MacroPreset } from '@/core/types';
import type { AnalyzeErrorCode } from '@/server/contract';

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
  disclaimer:
    'As recomendações são estimativas baseadas em referências populacionais e não substituem nutricionista ou médico.',
  common: {
    close: 'Fechar',
    cancel: 'Cancelar',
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
  diary: {
    meals: {
      breakfast: 'Café da manhã',
      lunch: 'Almoço',
      dinner: 'Jantar',
      snack: 'Lanches',
    } satisfies Record<Meal, string>,
    addToMeal: {
      breakfast: 'Adicionar ao café da manhã',
      lunch: 'Adicionar ao almoço',
      dinner: 'Adicionar ao jantar',
      snack: 'Adicionar aos lanches',
    } satisfies Record<Meal, string>,
    previousDay: 'Dia anterior',
    nextDay: 'Próximo dia',
    openCalendar: 'Escolher o dia no calendário',
    calendarTitle: 'Escolher o dia',
    monthYear: (month: string, year: number) => `${month} de ${year}`,
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    weekdaysShort: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'],
    goToday: 'Ir para hoje',
    dayA11y: (date: string) => `Diário de ${date}`,
    // calorias (§9 CalorieRing)
    caloriesTitle: 'Calorias',
    consumedLabel: 'consumidas',
    goalLine: (kcal: string) => `Meta: ${kcal}`,
    remaining: (kcal: string) => `Restam ${kcal}`,
    over: (kcal: string) => `${kcal} acima da meta`,
    noGoal: 'Registre seu peso no Perfil para ver a meta do dia.',
    ringA11y: (consumed: string, goal: string, status: string) =>
      `${consumed} consumidas de ${goal}. ${status}.`,
    // pizza (§9)
    pieTitle: 'Pizza do dia',
    pieTabs: { macros: 'Macros', meals: 'Refeições', foods: 'Alimentos' },
    pieEmpty: 'Registre uma refeição para ver a pizza.',
    macroLegend: (consumed: string, goal: string, pct: string) => `${consumed}/${goal} g (${pct})`,
    macroLegendNoGoal: (consumed: string, pct: string) => `${consumed} g (${pct})`,
    kcalShare: (kcal: string, pct: string) => `${kcal} (${pct})`,
    pctSpoken: (label: string, pct: string) => `${label} ${pct} por cento`,
    others: 'Outros',
    othersDetail: (n: number) => plural(n, 'alimento', 'alimentos'),
    macrosA11y: (parts: string) => `Pizza de macronutrientes do dia: ${parts}.`,
    mealsA11y: (parts: string) => `Calorias por refeição: ${parts}.`,
    foodsA11y: (parts: string) => `Alimentos com mais calorias: ${parts}.`,
    macroEnergyNote: (protein: string, carbs: string, fat: string, alcohol: string) =>
      `A pizza usa a energia dos macros (proteína ${protein} kcal/g, carboidrato ${carbs}, gordura ${fat}, álcool ${alcohol}); pode diferir um pouco da soma das calorias.`,
    // refeições (§8.3)
    add: 'Adicionar',
    mealEmpty: 'Nada registrado.',
    mealSubtotal: (kcal: string) => kcal,
    macrosMini: (p: string, c: string, f: string) => `P ${p} · C ${c} · G ${f}`,
    quickPortion: 'adição rápida',
    itemA11y: (name: string, portion: string, kcal: string) => `${name}, ${portion}, ${kcal}`,
    itemHint: 'Toque para editar. Deslize para a esquerda para editar ou excluir.',
    edit: 'Editar',
    delete: 'Excluir',
    deleted: (name: string) => `Excluído: ${name}.`,
    undo: 'Desfazer',
    added: (meal: string) => `Adicionado: ${meal}.`,
    // "+ Adicionar" (§8.3)
    addTitle: 'Adicionar',
    options: {
      search: 'Buscar',
      quick: 'Rápido (kcal/macros)',
      copyYesterday: 'Copiar de ontem',
      photo: 'Foto (IA)',
      describe: 'Descrever (IA)',
      barcode: 'Código de barras',
      savedMeals: 'Refeições salvas',
      copyMeal: 'Copiar refeição',
    },
    optionHints: {
      search: 'Procure na tabela TACO e nos alimentos que você já usou.',
      quick: 'Só as calorias (e os macros, se souber).',
      copyYesterday: 'Repete tudo o que foi registrado no dia anterior.',
      photo: 'Fotografe o prato e a IA estima os alimentos.',
      describe: 'Conte o que comeu, em poucas palavras, e a IA monta a lista.',
      barcode: 'Leia o código de barras de um produto.',
      savedMeals: 'Repita uma refeição que você salvou, ou salve esta.',
      copyMeal: 'Escolha o dia e a refeição para repetir aqui.',
    },
    copied: (n: number) => `${plural(n, 'item copiado', 'itens copiados')} do dia anterior.`,
    savedMeals: {
      title: 'Refeições salvas',
      empty: 'Nenhuma refeição salva ainda.',
      saveTitle: (meal: string) => `Salvar ${meal} deste dia`,
      saveHint: 'Dê um nome para repetir esses itens com um toque.',
      nameLabel: 'Nome da refeição',
      save: 'Salvar refeição',
      saved: (name: string) => `"${name}" salva.`,
      added: (n: number) => `${plural(n, 'item adicionado', 'itens adicionados')}.`,
      summary: (n: number, kcal: string) => `${plural(n, 'item', 'itens')} · ${kcal} kcal`,
      delete: (name: string) => `Excluir ${name}`,
      deleted: (name: string) => `"${name}" excluída.`,
      nameRequired: 'Dê um nome.',
    },
    copyMeal: {
      title: 'Copiar refeição',
      from: 'De qual dia?',
      empty: 'Nada registrado neste dia.',
      mealA11y: (meal: string, summary: string) => `${meal}: ${summary}. Copiar`,
      copied: (n: number) => `${plural(n, 'item copiado', 'itens copiados')}.`,
    },
    recipe: {
      title: 'Receita',
      nameLabel: 'Nome da receita',
      ingredients: 'Ingredientes',
      addIngredient: 'Adicionar ingrediente',
      noIngredients: 'Adicione os ingredientes com as quantidades usadas.',
      amountLabel: (name: string) => `Quantidade de ${name}`,
      remove: (name: string) => `Tirar ${name}`,
      yieldLabel: 'Peso pronto (g), opcional',
      yieldHint: (sum: string) =>
        `Ao cozinhar, o peso muda. Sem o peso pronto, o app usa a soma dos ingredientes (${sum}).`,
      portionsLabel: 'Rende quantas porções? (opcional)',
      portionName: '1 porção',
      per100: (kcal: string) => `Pronta: ${kcal} kcal por 100 g`,
      missingNote:
        'Nutrientes que faltam em algum ingrediente ficam como desconhecidos na receita.',
      save: 'Salvar receita',
      saved: (name: string) => `Receita "${name}" salva.`,
      delete: 'Excluir receita',
      deleted: (name: string) => `Receita "${name}" excluída.`,
      errors: {
        name: 'Dê um nome à receita.',
        items: 'Adicione pelo menos um ingrediente.',
        amount: (min: string, max: string) => `Informe quantidades entre ${min} e ${max}.`,
        yield: (min: string, max: string) => `O peso pronto deve ficar entre ${min} e ${max} g.`,
        portions: (min: string, max: string) => `Porções: de ${min} a ${max}.`,
      },
      edit: 'Editar receita',
    },
    completeDay: {
      hint: 'Registrou tudo o que comeu neste dia? Marque-o como completo: os dias completos ajustam o cálculo do seu gasto.',
      mark: 'Marcar dia como completo',
      done: 'Dia completo',
      doneA11y: 'Dia marcado como completo',
      doneHint: 'Este dia entra na calibração do seu gasto.',
      unmark: 'Desmarcar',
    },
    nothingToCopy: 'O dia anterior não tem nada registrado.',
    // busca (§8.5)
    searchTitle: 'Buscar alimento',
    searchLabel: 'Buscar alimento',
    searchPlaceholder: 'ex.: arroz cozido',
    searchTabs: { all: 'Todos', recent: 'Recentes', favorites: 'Favoritos', mine: 'Meus' },
    emptyMine: 'Os alimentos e receitas que você criar aparecem aqui.',
    createFood: 'Criar alimento',
    createRecipe: 'Criar receita',
    typeToSearch: 'Digite pelo menos 2 letras.',
    noResults: 'Nenhum alimento encontrado.',
    emptyRecent: 'Os alimentos que você registrar aparecem aqui.',
    emptyFavorites: 'Toque na estrela de um alimento para guardá-lo aqui.',
    per100: (kcal: string, basis: string) => `${kcal} kcal/100 ${basis}`,
    unknownKcal: 'kcal desconhecidas',
    sources: {
      taco: 'TACO',
      off: 'Open Food Facts',
      usda: 'USDA',
      custom: 'Meu alimento',
      label: 'Rótulo',
      ai: 'IA',
      recipe: 'Receita',
    },
    // detalhe (§8.5)
    detailTitle: 'Alimento',
    portionTitle: 'Porção',
    amountLabel: (unit: string) => `Quantidade (${unit})`,
    portionChip: (label: string) => label,
    gramsChip: (amount: string, unit: string) => `${amount} ${unit}`,
    mealLabel: 'Refeição',
    nutritionTitle: (portion: string) => `Na porção (${portion})`,
    pctOfGoal: (pct: string) => `${pct} da meta`,
    pctOfLimit: (pct: string) => `${pct} do limite`,
    unknown: 'sem dado',
    favorite: 'Adicionar aos favoritos',
    unfavorite: 'Tirar dos favoritos',
    novaUltra: 'Ultraprocessado (NOVA 4)',
    // editar item
    editTitle: 'Editar item',
    save: 'Salvar',
    deleteItem: 'Excluir item',
    // adição rápida
    quickTitle: 'Adição rápida',
    quickName: 'Nome (opcional)',
    quickNameDefault: 'Adição rápida',
    quickKcal: 'Calorias',
    quickMacrosHint:
      'Macros são opcionais. O que ficar em branco conta como "sem dado", não como zero.',
    quickProtein: 'Proteína',
    quickCarbs: 'Carboidrato',
    quickFat: 'Gordura',
    errors: {
      amount: 'Informe uma quantidade entre 1 e 5.000.',
      kcal: 'Informe as calorias (de 0 a 10.000).',
      macro: 'Informe um número de 0 a 1.000 (ou deixe em branco).',
    },
    // água (§8.3)
    waterTitle: 'Água',
    waterOf: (ml: string, goal: string) => `${ml} de ${goal}`,
    add250: '+250 mL',
    add500: '+500 mL',
    undoWater: 'Desfazer',
    waterA11y: (ml: string, goal: string) => `Água: ${ml} de ${goal}`,
    // destaques (§8.3)
    highlightsTitle: 'Destaques do dia',
    highlights: {
      fiber: 'Fibra',
      sodium: 'Sódio',
      sugar: 'Açúcar adicionado',
    },
    highlightValue: (value: string, goal: string) => `${value} de ${goal}`,
    statusText: {
      below: 'abaixo da meta',
      reached: 'meta atingida',
      within: 'dentro do limite',
      above: 'acima do limite',
    },
    noData: 'sem dados',
    partialData: (pct: string) => `dados parciais (${pct})`,
    sugarNote:
      'Limite da OMS para açúcares livres; conta o açúcar adicionado informado nos rótulos.',
  },
  progress: {
    adaptive: {
      title: 'Calibração do gasto',
      requirements: (share: string, weighings: string, minDays: number, maxDays: number) =>
        `Com ${minDays} a ${maxDays} dias de registro, o app compara o que você comeu com a tendência do seu peso e sugere o seu gasto real. Precisa de pelo menos ${share} dos dias marcados como completos no diário e ${weighings} pesagens no período.`,
      progress: (windowDays: number, days: number, weighings: number) =>
        `Nos últimos ${windowDays} dias: ${plural(days, 'dia completo', 'dias completos')} e ${plural(weighings, 'pesagem', 'pesagens')}.`,
      suggestion: (value: string) => `Seu gasto real parece ser ~${value}.`,
      basis: (intake: string, days: number, change: string, trendDays: number, formula: string) =>
        `Média de ${intake} em ${plural(days, 'dia completo', 'dias completos')}; tendência do peso: ${change} em ${plural(trendDays, 'dia', 'dias')}. A fórmula dá ${formula}.`,
      clamped: (observed: string, limit: string) =>
        `A conta deu ${observed}, mais de ${limit} longe da fórmula; a sugestão ficou no limite. Confira se os dias marcados estão completos.`,
      accept: (value: string) => `Usar ${value}`,
      inUse: (value: string, formula: string) =>
        `Em uso: ${value}, calibrado pelo seu histórico (a fórmula dá ${formula}).`,
      revert: 'Voltar à fórmula',
    },
    rapidLoss: (pct: string) =>
      `Seu peso caiu mais de ${pct} por semana nas últimas 2 semanas. Perda rápida assim merece atenção: procure um profissional de saúde.`,
    chartTitle: 'Peso',
    ranges: { '1M': '1M', '3M': '3M', '6M': '6M', '1A': '1A', all: 'Tudo' },
    rangesA11y: 'Período do gráfico',
    legend: {
      weighings: 'Pesagens',
      trend: 'Tendência',
      target: 'Meta',
      healthy: 'Faixa saudável',
    },
    chartEmpty: 'Registre pesagens para ver o gráfico.',
    chartA11y: (from: string, to: string, first: string, last: string, trend: string) =>
      `Gráfico de peso de ${from} a ${to}: de ${first} para ${last}; tendência ${trend}.`,
    selected: (date: string, weight: string, trend: string) =>
      `${date}: ${weight} (tendência ${trend})`,
    register: 'Registrar peso',
    stats: {
      current: 'Atual',
      trend: 'Tendência',
      lost: 'Perdido',
      gained: 'Ganho',
      rate: 'Ritmo',
      forecast: 'Previsão da meta',
      start: 'Inicial',
      change7: '7 dias',
      change30: '30 dias',
      goalProgress: 'Caminho até a meta',
    },
    ratePerWeek: (kg: string) => `${kg}/semana`,
    noValue: '—',
    forecast: {
      reached: 'Meta atingida',
      no_rate: 'Precisa de mais pesagens (4 em 10 dias)',
      not_losing: 'Sem perda no último mês',
      unreliable: 'Sem previsão confiável',
      ok: (date: string) => date,
      noGoal: 'Sem peso-meta',
    },
    caloriesTitle: 'Calorias por dia',
    calorieRanges: { 7: '7 dias', 30: '30 dias' },
    calorieRangesA11y: 'Período das calorias',
    adherence: (logged: number, total: number) => `${logged} de ${total} dias registrados`,
    goalLine: (kcal: string) => `Meta ${kcal}`,
    barsA11y: (days: number, logged: number, average: string, goal: string) =>
      `Calorias dos últimos ${days} dias: ${logged} dias registrados, média de ${average} nos dias registrados; meta ${goal}.`,
    barSelected: (date: string, kcal: string) => `${date}: ${kcal}`,
    notLogged: 'sem registro',
    weeklyPieTitle: 'Macros — média da semana',
    kcalPerDay: 'kcal/dia',
    weeklyPieEmpty: 'Registre refeições nesta semana para ver a média.',
    weeklyPieDays: (n: number) => `Média de ${plural(n, 'dia registrado', 'dias registrados')}.`,
    perDay: (g: string, pct: string) => `${g} g/dia (${pct})`,
    historyTitle: 'Histórico de pesagens',
    historyEmpty: 'Nenhuma pesagem ainda.',
    showMore: 'Mostrar mais',
    waist: (cm: string) => `cintura ${cm} cm`,
    historyItemA11y: (date: string, weight: string) => `${date}: ${weight}. Toque para editar.`,
    // registrar / editar
    newTitle: 'Registrar peso',
    editTitle: 'Editar pesagem',
    dateLabel: 'Data',
    changeDate: 'Trocar a data',
    weightLabel: 'Peso',
    waistLabel: 'Cintura (opcional)',
    waistHint: 'Medida na altura do umbigo, sem apertar.',
    noteLabel: 'Observação (opcional)',
    save: 'Salvar',
    delete: 'Excluir pesagem',
    deleted: (date: string) => `Pesagem de ${date} excluída.`,
    saved: 'Pesagem salva.',
    errors: {
      future: 'A data não pode ser no futuro.',
      invalidDate: 'Data inválida.',
      waist: 'Informe a cintura em cm (de 40 a 250) ou deixe em branco.',
      note: 'Use até 200 caracteres.',
    },
  },
  // Nutrientes (§8.7)
  nutrientsScreen: {
    periods: { day: 'Dia', week: 'Semana' },
    periodsA11y: 'Período',
    weekRange: (from: string, to: string) => `${from} a ${to}`,
    loggedDays: (n: number) => plural(n, 'dia com registro', 'dias com registro'),
    weekNote: 'Média por dia com registro: dias sem nada não puxam a média para baixo.',
    previousWeek: 'Semana anterior',
    nextWeek: 'Próxima semana',
    dayA11y: (date: string) => `Nutrientes de ${date}`,
    weekA11y: (from: string, to: string) => `Nutrientes da semana de ${from} a ${to}`,
    emptyDay: 'Nada registrado neste dia.',
    emptyWeek: 'Nada registrado nestes 7 dias.',
    openDiary: 'Abrir o diário',
    noTargets: 'Registre seu peso para ver as metas de cada nutriente.',
    compareTitle: 'Macros: consumido × meta',
    compareHint: 'Anel de fora: consumido. Anel de dentro: meta.',
    compareLegend: (consumed: string, goal: string, pct: string, goalPct: string) =>
      `${consumed}/${goal} g · ${pct} (meta ${goalPct})`,
    compareLegendNoGoal: (consumed: string, pct: string) => `${consumed} g · ${pct}`,
    compareA11y: (consumed: string, goal: string) =>
      `Energia dos macros. Consumido: ${consumed}. Meta: ${goal}.`,
    kcalPerDay: 'kcal/dia',
    sections: {
      macro: 'Energia e macronutrientes',
      fat_detail: 'Gorduras',
      mineral: 'Minerais',
      vitamin: 'Vitaminas',
      other: 'Outros',
    },
    status: {
      below: 'Abaixo da meta',
      reached: 'Meta atingida',
      withinGoal: 'Dentro da meta',
      withinLimit: 'Dentro do limite',
      withinUl: 'Abaixo do limite superior (UL)',
      aboveGoal: 'Acima da meta',
      aboveLimit: 'Acima do limite',
      aboveUl: 'Acima do limite superior (UL)',
    },
    noData: 'Sem dados',
    info: 'Informativo',
    partial: (pct: string) => `dados parciais (${pct})`,
    valueOf: (value: string, goal: string) => `${value} de ${goal}`,
    pctOfGoal: (pct: string) => `${pct} da meta`,
    pctOfLimit: (pct: string) => `${pct} do limite`,
    pctOfUl: (pct: string) => `${pct} do UL`,
    coverageNote:
      'Nem todo alimento traz todos os nutrientes (a TACO, por exemplo, não tem vitamina D). Os totais somam só o que é conhecido, e cada linha avisa quando os dados são parciais.',
    ulAlert: (names: string) =>
      `Acima do limite superior (UL): ${names}. Toque no nutriente para ver de onde veio.`,
    rowHint: 'Mostra os alimentos que mais contribuíram',
    // detalhe
    detailTitle: 'Nutriente',
    consumedDay: 'No dia',
    consumedWeek: 'Média por dia com registro',
    goalSources: {
      calories: 'Meta de calorias do seu plano',
      macros: 'Meta do seu plano de macros',
      fiber: 'Meta de fibra: o maior valor entre a da OMS e a AI do IOM',
      who: 'Limite da OMS',
      rda: 'Meta: RDA (ingestão diária recomendada)',
      ai: 'Meta: AI (ingestão adequada)',
    },
    referencesTitle: 'Referências',
    goalLine: (label: string, value: string) => `${label}: ${value}`,
    ulLine: (value: string) => `Limite superior (UL): ${value}`,
    ulScopes: {
      supplements_only: (value: string) =>
        `O limite superior (UL), ${value}, vale só para suplementos e formas sintéticas. Não há alerta pelo diário.`,
      synthetic_only: (value: string) =>
        `O limite superior (UL), ${value}, vale só para a forma sintética (suplementos e alimentos fortificados). Não há alerta pelo diário.`,
      folic_acid_only: (value: string) =>
        `O limite superior (UL), ${value}, vale só para o ácido fólico (suplementos e alimentos fortificados). Não há alerta pelo diário.`,
      pharmacological_only: (value: string) =>
        `O limite superior (UL), ${value}, vale só para o magnésio de suplementos e remédios, não para o dos alimentos. Não há alerta pelo diário.`,
      preformed_retinol: (value: string) =>
        `O limite superior (UL), ${value}, vale só para a vitamina A pré-formada: o alerta usa o retinol.`,
      total: (value: string) => `Limite superior (UL): ${value}.`,
    },
    notes: {
      niacin:
        'A TACO traz a niacina pré-formada; a meta (DRI) é em equivalentes de niacina, que incluem a formada a partir do triptofano. Por isso a % pode ficar abaixo do real.',
      addedSugars:
        'O limite da OMS é para açúcares livres. O app compara os açúcares adicionados dos rótulos, a aproximação usual; a TACO não traz açúcares.',
    },
    references: {
      salt_g: (salt: string) => `O limite equivale a ${salt} de sal.`,
      dri_ai: (value: string) =>
        `AI (ingestão adequada) do IOM: ${value}. O app usa o limite da OMS, que é mais alto.`,
      cdrr: (value: string) => `CDRR (redução do risco de doenças crônicas): ${value}.`,
      who_min: (value: string) => `A OMS recomenda pelo menos ${value} por dia.`,
      who_fiber: (value: string) => `OMS: pelo menos ${value} por dia.`,
    },
    coverageLine: (pct: string) => `Cobertura dos dados: ${pct} das calorias`,
    contributorsTitle: 'Quem mais contribuiu',
    contributorsTitleWeek: 'Quem mais contribuiu (média por dia)',
    contributorsEmpty: 'Nenhum alimento somou esse nutriente.',
    contributorA11y: (name: string, amount: string, share: string) =>
      `${name}: ${amount}, ${share} do total`,
    /** Fatia que arredondaria para 0%, mas não é zero. */
    shareUnderOne: '<1%',
    shareUnderOneSpoken: 'menos de 1%',
    missingTitle: 'Sem esse dado (não entram na soma)',
  },
  reminders: {
    title: 'Lembretes',
    weighToggle: 'Lembrete semanal de pesagem',
    weighHint: 'Um aviso no celular, no dia e horário escolhidos (funciona sem internet).',
    weekdayLabel: 'Dia da semana',
    timeLabel: 'Horário',
    weekdays: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    times: ['07:00', '08:00', '09:00', '20:00'],
    notificationTitle: 'Hora de se pesar',
    notificationBody: 'Registre seu peso no ProjeFit para acompanhar a tendência.',
    denied: 'Sem permissão para notificações. Ative nas configurações do celular.',
    error: 'Não foi possível ajustar o lembrete agora. Tente de novo.',
    unsupported: 'Lembretes só funcionam no app do celular.',
    scheduled: (day: string, time: string) => `Lembrete marcado: ${day}, ${time}.`,
    mealTitle: 'Lembretes de refeição',
    mealHint: 'Um aviso por dia, no horário escolhido, para registrar o que comeu.',
    mealOff: 'Sem lembrete',
    mealTimeA11y: (meal: string, time: string) => `${meal}: lembrete às ${time}`,
    mealOffA11y: (meal: string) => `${meal}: sem lembrete`,
    mealScheduled: 'Lembretes de refeição marcados.',
    mealNotificationTitle: (meal: string) => `Hora de registrar: ${meal}`,
    mealNotificationBody: 'Anote o que comeu no ProjeFit. Leva poucos toques.',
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
    mealsTitle: 'Refeições',
    snacksToggle: 'Mostrar a seção "Lanches"',
    snacksHint: 'Desligado, um lanche registrado vai para a refeição mais próxima do horário.',
  },
  scanner: {
    /** Mensagens do servidor (/api/analyze), por código de erro (§7.2). */
    errors: {
      invalid_request: 'Pedido inválido. Atualize o app e tente de novo.',
      unsupported_mode: 'Este tipo de leitura ainda não está disponível.',
      invalid_image: 'Não foi possível ler a imagem. Tire outra foto.',
      unauthorized: 'O servidor não reconheceu o app. Atualize o app.',
      too_large: 'A imagem ficou grande demais. Tente de novo.',
      rate_limited: 'Muitas análises em pouco tempo. Espere um pouco e tente de novo.',
      ai_not_configured: 'A análise por IA ainda não está configurada no servidor.',
      ai_refused: 'A IA não conseguiu analisar esta imagem. Tente outra foto ou busque o alimento.',
      ai_invalid: 'A IA respondeu de um jeito inesperado. Tente de novo.',
      ai_busy: 'O serviço de IA está ocupado agora. Tente de novo em instantes.',
      ai_error: 'Não foi possível analisar agora. Tente de novo ou busque o alimento.',
      timeout: 'A análise demorou demais. Tente de novo ou busque o alimento.',
    } as const satisfies Record<AnalyzeErrorCode, string>,
    discarded: (n: number) =>
      n === 1
        ? '1 item foi descartado por valores fora do esperado.'
        : `${n} itens foram descartados por valores fora do esperado.`,
    tooManyItems: (max: number) => `Só os ${max} primeiros itens foram considerados.`,
    /** Falhas antes de chegar ao servidor (ou resposta ilegível). */
    queue: {
      later: 'Analisar depois',
      laterHint: 'A foto fica guardada no aparelho; analise quando a internet voltar.',
      queued: 'Foto guardada para analisar depois.',
      title: 'Fotos para analisar',
      banner: (n: number) =>
        n === 1 ? '1 foto esperando análise' : `${n} fotos esperando análise`,
      bannerHint: 'Tire as fotos sem internet e analise depois.',
      empty: 'Nenhuma foto esperando.',
      item: (meal: string, day: string) => `${meal} · ${day}`,
      analyze: 'Analisar agora',
      delete: 'Excluir foto',
      deleted: 'Foto excluída.',
      photoA11y: (meal: string, day: string) => `Foto do prato: ${meal}, ${day}`,
    },
    clientErrors: {
      offline: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
      client_timeout: 'A análise demorou demais. Tente de novo ou busque o alimento.',
      bad_response: 'O servidor respondeu de um jeito inesperado. Tente de novo.',
    },
    // câmera (§8.4)
    modes: { dish: 'Prato (IA)', barcode: 'Código de barras', label: 'Rótulo' },
    modesLabel: 'Tipo de leitura',
    hint: 'Enquadre o prato inteiro, de cima, com boa luz.',
    shutter: 'Fotografar o prato',
    gallery: 'Galeria',
    galleryHint: 'Escolher uma foto da galeria',
    describe: 'Descrever',
    describeHintShort: 'Descrever a refeição em texto',
    flashOn: 'Ligar o flash',
    flashOff: 'Desligar o flash',
    close: 'Fechar o scanner',
    preparing: 'Preparando a foto…',
    permissionTitle: 'Permita o uso da câmera',
    permissionText:
      'A câmera serve para fotografar a refeição ou o rótulo e para ler o código de barras. As fotos vão para a análise e não ficam guardadas.',
    permissionButton: 'Permitir câmera',
    permissionSettings: 'Abrir configurações',
    permissionDenied:
      'A câmera está bloqueada para o ProjeFit. Libere nas configurações do celular ou use as opções abaixo.',
    cameraError: 'Não foi possível abrir a câmera. Use as opções abaixo.',
    imageError: 'Não foi possível preparar esta foto. Tente outra.',
    imageTooLarge: 'A foto ficou grande demais mesmo comprimida. Tente outra.',
    // revisar (§7.7)
    reviewTitle: 'Revisar',
    analyzing: 'Analisando sua refeição…',
    analyzingHint: 'Costuma levar alguns segundos.',
    notFoodTitle: 'Não encontramos comida aqui',
    notFoodText: 'Tente outra foto, com o prato inteiro e boa luz, ou busque o alimento.',
    notFoodTextDescribe:
      'Não reconhecemos comida na descrição. Escreva o que você comeu e, se souber, as quantidades.',
    errorTitle: 'Não deu para analisar',
    emptyItems: 'Nenhum item na lista. Adicione um item ou tente outra foto.',
    retry: 'Tentar de novo',
    newPhoto: 'Tirar outra foto',
    searchInstead: 'Buscar manualmente',
    describeInstead: 'Descrever a refeição',
    editDescription: 'Editar descrição',
    confidence: { alta: 'Confiança alta', media: 'Confiança média', baixa: 'Confiança baixa' },
    matched: (source: string, name: string) => `${source} · ${name}`,
    changeFood: (name: string) => `Trocar o alimento de ${name}`,
    changeTitle: 'Trocar alimento',
    changeHint: 'Escolha o alimento que melhor descreve este item.',
    selected: 'Escolhido',
    amountLabel: (name: string) => `Quantidade de ${name}`,
    decrease: (step: string) => `Diminuir ${step}`,
    increase: (step: string) => `Aumentar ${step}`,
    multipliers: { '0.5': '½×', '1': '1×', '1.5': '1½×', '2': '2×' },
    multiplierLabel: (label: string) => `${label} a quantidade estimada`,
    remove: (name: string) => `Remover ${name}`,
    addItem: 'Adicionar item',
    totalTitle: 'Total',
    notesTitle: 'Observações da IA',
    save: 'Salvar no diário',
    saved: (n: number, meal: string) => `${plural(n, 'item salvo', 'itens salvos')} em ${meal}.`,
    undo: 'Desfazer',
    review: 'Revisar',
    undone: 'Pronto, os itens saíram do diário.',
    // descrever (modo texto)
    describeTitle: 'Descrever (IA)',
    describeLabel: 'O que você comeu?',
    describePlaceholder: 'Ex.: almocei arroz, feijão, um bife e salada',
    describeCount: (n: number, max: number) => `${n}/${max}`,
    describeHint:
      'Diga as quantidades, se souber (ex.: 2 colheres de arroz). Sem elas, a IA usa porções caseiras típicas.',
    describeExamplesLabel: 'Exemplos',
    describeExamples: [
      'Almocei arroz, feijão, um bife e salada de alface e tomate',
      '2 pães franceses com manteiga e um café com leite',
      'Um prato de macarrão ao sugo e um copo de suco de laranja',
    ],
    describeSubmit: 'Analisar',
    describeEmpty: 'Escreva o que você comeu.',
    // perfil
    settingsTitle: 'Scanner',
    autoLogToggle: 'Salvar direto depois da análise',
    autoLogHint:
      'Os itens vão para o diário sem passar pela revisão. Por 6 segundos dá para desfazer ou revisar.',
  },
  // código de barras (§7.8) e Open Food Facts (§6.3)
  barcode: {
    hint: 'Aponte para o código de barras do produto.',
    typeCode: 'Digitar',
    typeCodeHint: 'Digitar os números do código de barras',
    codeLabel: 'Código de barras (só os números)',
    codePlaceholder: 'Ex.: 7891000412855',
    search: 'Buscar produto',
    invalidCode: 'Esse código não parece válido. Confira os números (8, 12 ou 13 dígitos).',
    searching: 'Buscando o produto…',
    lookupError: 'Não foi possível buscar o produto agora. Tente de novo.',
    notFoundTitle: 'Produto não encontrado',
    notFoundText: (code: string) =>
      `O código ${code} não está no Open Food Facts. Fotografe a tabela nutricional ou preencha os dados.`,
    incompleteTitle: 'Cadastro incompleto',
    incompleteText: (name: string) =>
      `${name} está no Open Food Facts, mas sem as calorias do produto como vendido.`,
    incompleteNameless:
      'O produto está no Open Food Facts, mas sem as calorias do produto como vendido.',
    usePrepared: 'Usar os valores do produto preparado',
    photographLabel: 'Fotografar o rótulo',
    fillManually: 'Preencher à mão',
    scanAnother: 'Ler outro código',
    retry: 'Tentar de novo',
    errors: {
      offline:
        'Sem internet. Produtos já lidos antes funcionam sem conexão; para um novo, conecte-se e tente de novo.',
      timeout: 'O Open Food Facts demorou para responder. Tente de novo.',
      rate_limited: 'Muitas consultas seguidas. Espere um minuto e tente de novo.',
      unavailable: 'O Open Food Facts não respondeu agora. Tente de novo em instantes.',
    },
    serving: 'Porção',
    wholePackage: 'Embalagem inteira',
    unnamed: (code: string) => `Produto ${code}`,
    preparedName: (name: string) => `${name} (preparado)`,
    attribution: 'Dados: Open Food Facts (ODbL)',
    novaNote:
      'O Guia Alimentar para a População Brasileira recomenda evitar alimentos ultraprocessados.',
    energyMismatch: (declared: string, computed: string) =>
      `Confira com a embalagem: ${declared} kcal não batem com proteína, carboidrato e gordura (≈ ${computed} kcal).`,
    edit: 'Corrigir dados',
  },
  // rótulo fotografado (§7.9)
  labelScan: {
    hint: 'Enquadre a tabela de informação nutricional, de perto e sem reflexo.',
    shutter: 'Fotografar o rótulo',
    manual: 'À mão',
    manualHint: 'Preencher os dados do alimento à mão',
    analyzing: 'Lendo o rótulo…',
    analyzingHint: 'Costuma levar alguns segundos.',
    illegibleTitle: 'Não deu para ler a tabela',
    illegibleText:
      'Fotografe só a tabela "Informação nutricional", de perto e com boa luz. Ela precisa ter a coluna por 100 g ou 100 mL.',
    errorTitle: 'Não deu para ler o rótulo',
    newPhoto: 'Tirar outra foto',
    retry: 'Tentar de novo',
    fillManually: 'Preencher à mão',
    reviewHint: 'Confira com a embalagem antes de salvar.',
    empty: 'Nenhum rótulo em leitura. Fotografe a tabela nutricional no scanner.',
  },
  // formulário de alimento (rótulo, à mão, correção)
  appearance: {
    title: 'Aparência',
    hint: 'No modo "Sistema", o app segue o tema claro ou escuro do celular.',
    options: { system: 'Sistema', light: 'Claro', dark: 'Escuro' },
  },
  aboutCard: {
    title: 'Sobre o app',
    methodology: 'Fontes e metodologia',
    methodologyHint: 'As contas das suas metas, com os seus números, e as referências.',
    about: 'Sobre e privacidade',
    aboutHint: 'O que fica no aparelho, o que sai e as licenças dos dados.',
  },
  methodology: {
    title: 'Fontes e metodologia',
    intro:
      'Cada número do app vem de uma fórmula ou tabela publicada. Aqui estão as contas com os seus dados de hoje.',
    noWeight: 'Registre um peso para ver as contas com os seus números.',
    bmiTitle: 'IMC (OMS)',
    bmiFormula: (weight: string, height: string, value: string, label: string) =>
      `IMC = ${weight} kg ÷ (${height} m)² = ${value} → ${label}`,
    bmiNote:
      'Classificação da OMS para adultos (8 classes). O IMC não diferencia músculo de gordura.',
    energyTitle: 'Gasto de energia e meta de calorias',
    method: (name: string) => `Método: ${name}.`,
    override: (value: string) =>
      `Você aceitou a calibração pelo seu histórico: o gasto usado é ${value} (média do que comeu nos dias completos, corrigida pela mudança da tendência do peso).`,
    target: (value: string) => `Meta diária: ${value}.`,
    macrosTitle: 'Macronutrientes',
    macroLine: (name: string, kcal: string, pct: string, kcalPerGram: string, grams: string) =>
      `${name} = ${kcal} × ${pct}% ÷ ${kcalPerGram} kcal/g = ${grams} g`,
    proteinFloor: (perKg: string, bmi: string, g: string) =>
      `Piso de proteína: ${perKg} g por kg (até o peso do IMC ${bmi}) = ${g}. A energia que faltava saiu do carboidrato.`,
    macrosNote: (protein: string, carbs: string, fat: string, alcohol: string) =>
      `Faixas aceitáveis de energia (AMDR, IOM): proteína ${protein}, carboidrato ${carbs}, gordura ${fat}. Álcool tem ${alcohol} kcal/g e não tem meta.`,
    othersTitle: 'Outras metas do dia',
    fiber: (g: string, who: string) =>
      `Fibra: ${g} (a maior entre a AI do IOM para sexo e idade e os ${who} da OMS).`,
    limits: (sat: string, sugar: string, sodium: string) =>
      `Limites da OMS: gordura saturada < 10% da energia (${sat}), açúcares livres < 10% (${sugar}), sódio < ${sodium}.`,
    micros:
      'Vitaminas e minerais: RDA ou AI das DRIs (National Academies / Health Canada) para o seu sexo e idade; limites superiores (UL) quando existem.',
    trendTitle: 'Tendência do peso',
    trend: (alpha: string) =>
      `O peso do dia oscila com água e sal. A tendência é uma média móvel exponencial (α = ${alpha} por dia), que reage devagar e mostra a direção de verdade.`,
    adaptiveTitle: 'Calibração do gasto',
    adaptive: (minDays: number, maxDays: number, weighings: number, deviation: string) =>
      `Com ${minDays} a ${maxDays} dias quase todos marcados como completos e ${weighings} pesagens ou mais, o app compara o que você comeu com a mudança da tendência e sugere um gasto ajustado (até ${deviation} de diferença da fórmula). Só passa a valer se você aceitar.`,
    kcalNote: (kcal: string) =>
      `${kcal} ≈ 1 kg de gordura é uma aproximação: o corpo muda com o tempo, por isso a calibração existe.`,
    safetyTitle: 'Proteções do app',
    safety: (male: string, female: string, deficit: string, rate: string) =>
      `Piso de ${male} (homens) e ${female} (mulheres), déficit de no máximo ${deficit} por dia e ritmo de até ${rate} do peso por semana. São regras de segurança do app (prática conservadora comum), não norma internacional. Gestantes e lactantes não recebem meta de perda.`,
    referencesTitle: 'Referências',
    references: [
      'OMS — classificação do IMC em adultos (TRS 894) e circunferência da cintura (2008).',
      'OMS — Healthy diet e diretrizes de gorduras e carboidratos (2023): açúcares livres, gordura saturada, trans, sódio e fibra.',
      'OMS — Potassium intake for adults and children (2012).',
      'National Academies (2023) — Dietary Reference Intakes for Energy (equações de EER).',
      'Health Canada — tabelas de DRIs (vitaminas e minerais) e equações de EER.',
      'IOM — DRIs de macronutrientes (AMDR, fibra) e de água e eletrólitos.',
      'Mifflin MD et al., Am J Clin Nutr 1990 (equação de Mifflin-St Jeor).',
      'NICE (2022) — relação cintura/estatura. SISVAN/Ministério da Saúde — IMC de pessoas idosas.',
      'ANVISA — IN nº 75/2020 e RDC nº 429/2020 (rotulagem nutricional e lupa frontal).',
      'Ministério da Saúde — Guia Alimentar para a População Brasileira, 2ª ed. (2014).',
    ],
    databasesTitle: 'Bases de alimentos',
    databases: [
      'TACO — Tabela Brasileira de Composição de Alimentos, 4ª ed. (NEPA/UNICAMP, 2011).',
      'Dados: Open Food Facts (ODbL) — produtos lidos pelo código de barras.',
      'USDA FoodData Central (domínio público) — alimentos reconhecidos pela IA.',
    ],
  },
  about: {
    title: 'Sobre e privacidade',
    version: (v: string) => `ProjeFit ${v}`,
    purpose:
      'Um app para acompanhar alimentação e peso com números transparentes. Não é um dispositivo médico.',
    privacyTitle: 'Seus dados',
    stays:
      'Ficam só neste aparelho: perfil, pesagens, diário, receitas e preferências. Não há conta nem nuvem.',
    leavesAi:
      'Quando você usa a foto ou a descrição por texto, a imagem ou o texto da refeição vai para análise pela API da Anthropic (Claude), pelo servidor do app. Pela documentação da Anthropic, esse conteúdo não é usado para treinar modelos e não fica guardado depois da análise (exceto conteúdo sinalizado por violar as políticas de uso, que pode ser mantido por até 2 anos).',
    leavesBarcode:
      'Ao ler um código de barras, só o número do código vai para o Open Food Facts, para buscar o produto.',
    noTracking: 'Sem anúncios, sem rastreadores e sem analytics.',
    rights: 'Exporte, faça backup ou apague todos os dados quando quiser, em Perfil › Seus dados.',
    licensesTitle: 'Dados e licenças',
    aiNoteTitle: 'Sobre a IA',
    aiNote:
      'A IA estima os alimentos e as porções da foto; ela pode errar. Por isso tudo passa pela revisão antes de entrar no diário. Os nutrientes vêm das tabelas (TACO, USDA) sempre que há correspondência; quando não há, aparece a estimativa da própria IA, marcada como "IA".',
  },
  data: {
    title: 'Seus dados',
    hint: 'Tudo fica só neste aparelho. Exporte, faça backup ou apague quando quiser.',
    exportDiary: 'Exportar diário (CSV)',
    exportWeights: 'Exportar pesagens (CSV)',
    exportHint: 'Abre em planilhas (Excel, Planilhas Google).',
    backup: 'Fazer backup (JSON)',
    backupHint: 'Um arquivo com todos os seus dados, para guardar ou passar para outro aparelho.',
    restore: 'Restaurar backup',
    restoreHint: 'Troca os dados deste aparelho pelos do arquivo.',
    deleteAll: 'Apagar todos os dados',
    deleteHint: 'Perfil, diário, pesagens, receitas e preferências. Não dá para desfazer.',
    exported: 'Arquivo pronto.',
    nothingToExport: 'Ainda não há nada para exportar.',
    shareUnavailable: 'Este aparelho não permite compartilhar arquivos.',
    exportError: 'Não foi possível criar o arquivo.',
    restoreInvalidJson: 'Este arquivo não é um backup do ProjeFit (JSON inválido).',
    restoreInvalidFormat: 'Este arquivo não é um backup do ProjeFit, ou é de uma versão diferente.',
    restoreReadError: 'Não foi possível ler o arquivo.',
    restoreError: 'Não foi possível restaurar. Seus dados continuam como estavam.',
    restoreConfirmTitle: 'Restaurar este backup?',
    restoreSummary: (date: string, log: number, weights: number) =>
      `Backup de ${date}: ${log === 1 ? '1 item' : `${log} itens`} no diário e ${weights === 1 ? '1 pesagem' : `${weights} pesagens`}. Os dados atuais deste aparelho serão substituídos.`,
    restoreConfirm: 'Substituir meus dados',
    restored: 'Backup restaurado.',
    deleteConfirmTitle: 'Apagar tudo?',
    deleteConfirmText:
      'Seu perfil, diário, pesagens, receitas e preferências serão apagados deste aparelho. Se quiser guardar, faça um backup antes.',
    deleteConfirm: 'Sim, apagar tudo',
    deleted: 'Todos os dados foram apagados.',
    cancel: 'Cancelar',
    fileDiary: 'projefit-diario',
    fileWeights: 'projefit-pesagens',
    fileBackup: 'projefit-backup',
    csv: {
      date: 'Data',
      meal: 'Refeição',
      food: 'Alimento',
      brand: 'Marca',
      amount: 'Quantidade',
      unit: 'Unidade',
      serving: 'Porção',
      source: 'Fonte',
      weight: 'Peso (kg)',
      waist: 'Cintura (cm)',
      bodyFat: 'Gordura corporal (%)',
      note: 'Observação',
    },
  },
  foodForm: {
    newTitle: 'Novo alimento',
    editTitle: 'Corrigir alimento',
    labelTitle: 'Alimento do rótulo',
    name: 'Nome',
    brand: 'Marca (opcional)',
    basis: 'Valores por',
    basisOptions: { g: '100 g', ml: '100 mL' },
    servingTitle: 'Porção (opcional)',
    servingLabel: 'Nome da porção',
    servingLabelPlaceholder: 'Ex.: 1 copo',
    servingAmount: (unit: string) => `Tamanho (${unit})`,
    nutritionTitle: (basis: string) => `Informação nutricional por ${basis}`,
    fields: {
      energy_kcal: 'Valor energético (kcal)',
      carbs_g: 'Carboidratos (g)',
      sugars_g: 'Açúcares totais (g)',
      added_sugars_g: 'Açúcares adicionados (g)',
      protein_g: 'Proteínas (g)',
      fat_g: 'Gorduras totais (g)',
      sat_fat_g: 'Gorduras saturadas (g)',
      trans_fat_g: 'Gorduras trans (g)',
      fiber_g: 'Fibra alimentar (g)',
      sodium_mg: 'Sódio (mg)',
    },
    optionalHint: 'Deixe vazio o que não estiver na embalagem.',
    barcode: (code: string) => `Código de barras ${code}`,
    otherNutrients: (n: number) =>
      n === 1
        ? 'Mais 1 nutriente lido do rótulo será salvo junto.'
        : `Mais ${n} nutrientes lidos do rótulo serão salvos junto.`,
    save: 'Salvar alimento',
    editHint: 'A correção vale para os próximos registros; o que já está no diário não muda.',
    errors: {
      name: 'Dê um nome ao alimento.',
      required: 'Preencha este valor.',
      number: 'Use só números (ex.: 12,5).',
      range: (max: string) => `Use um valor de 0 a ${max}.`,
      servingAmount: 'Use um tamanho de 1 a 2.000.',
      servingLabel: 'Dê um nome à porção ou deixe os dois campos vazios.',
    },
  },
} as const;

export type Strings = typeof ptBR;
