/**
 * Textos da interface em português do Brasil (PLANO §1.7).
 * Para trocar o nome do app, altere `appName` aqui e `expo.name` em app.json.
 */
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
} as const;

export type Strings = typeof ptBR;
