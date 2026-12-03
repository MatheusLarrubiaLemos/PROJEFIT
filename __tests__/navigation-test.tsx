import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { saveProfile } from '@/db/repositories/profile';
import { addWeight } from '@/db/repositories/weights';
import { seedTaco } from '@/db/seed-taco';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

// O app real usa o expo-sqlite; nos testes, o mesmo schema e migrations sobre o sql.js.
let mockDb: AppDb | null = null;
jest.mock('@/db/database-provider', () => ({
  DatabaseProvider: ({ children }: PropsWithChildren) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DbContext: Ctx } = require('@/db/db-context');
    return <Ctx.Provider value={mockDb}>{children}</Ctx.Provider>;
  },
}));

beforeAll(async () => {
  mockDb = await createTestDb();
  seedTaco(mockDb);
  // Com perfil salvo, o app abre nas abas (sem perfil, vai para o onboarding).
  saveProfile(mockDb, {
    sex: 'male',
    birthDate: '1996-01-01',
    heightCm: 180,
    activityLevel: 'low_active',
    goal: 'lose',
    targetWeightKg: 80,
    weeklyRateKg: 0.5,
    mealsConfig: DEFAULT_MEALS_CONFIG,
  });
  addWeight(mockDb, { date: '2026-12-01', weightKg: 90 });
});

// Renderiza as rotas reais de src/app em memória (expo-router/testing-library).
describe('navegação principal (PLANO §8.1)', () => {
  it('abre em Hoje e mostra as abas na ordem do plano', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });

    expect(screen).toHavePathname('/');
    for (const label of [t.tabs.today, t.tabs.progress, t.tabs.nutrients, t.tabs.profile]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getByLabelText(t.scannerButton.label)).toBeTruthy();
  });

  it('o botão central abre o scanner em tela cheia', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });

    await fireEvent.press(screen.getByTestId('scanner-tab-button'));

    expect(screen).toHavePathname('/scanner');
  });

  it('abre a aba /progresso (peso, gráficos e histórico)', async () => {
    await renderRouter('./src/app', { initialUrl: '/progresso' });
    expect(screen).toHavePathname('/progresso');
    expect(screen.getByTestId('progress-screen')).toBeTruthy();
    expect(screen.getByTestId('weight-card')).toBeTruthy();
  });

  it('abre a aba /nutrientes (dia ou semana; sem registro, o atalho para o diário)', async () => {
    await renderRouter('./src/app', { initialUrl: '/nutrientes' });
    expect(screen).toHavePathname('/nutrientes');
    expect(screen.getByTestId('nutrients-screen')).toBeTruthy();
    expect(screen.getByTestId('nutrients-period')).toBeTruthy();
    expect(screen.getByTestId('nutrients-empty')).toBeTruthy();
  });

  it('abre o Perfil com os dados, o IMC e as metas', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    expect(screen).toHavePathname('/perfil');
    expect(screen.getByTestId('profile-data')).toBeTruthy();
    expect(screen.getByTestId('bmi-card')).toBeTruthy();
    expect(screen.getByTestId('targets-card')).toBeTruthy();
  });

  it('sem perfil, qualquer link vai para o onboarding', async () => {
    const withProfile = mockDb;
    mockDb = await createTestDb();
    try {
      await renderRouter('./src/app', { initialUrl: '/progresso' });
      expect(screen).toHavePathname('/boas-vindas');
    } finally {
      // Mesmo se a verificação falhar, os próximos testes voltam ao banco com perfil.
      mockDb = withProfile;
    }
  });

  it('link direto para /scanner abre o scanner sem aviso de modal', async () => {
    const warn = jest.spyOn(console, 'warn');
    try {
      await renderRouter('./src/app', { initialUrl: '/scanner' });
      expect(screen).toHavePathname('/scanner');
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('no modo de desenvolvimento, o Perfil mostra o menu com a TACO carregada e a busca', async () => {
    await renderRouter('./src/app', { initialUrl: '/perfil' });
    expect(screen.getByTestId('dev-counts').props.children).toContain('597 alimentos');
    await fireEvent.changeText(screen.getByLabelText(t.dev.searchLabel), 'arroz cozido');
    const results = screen.getAllByTestId('dev-search-result');
    expect(results.length).toBeGreaterThan(0);
    expect(String(results[0]?.props.children)).toMatch(
      /^Arroz, .*cozido — \d+ kcal\/100 g \(TACO\)$/,
    );
    const realWeight = 'Peso atual: 90,0 kg';
    expect(screen.getByLabelText(realWeight)).toBeTruthy();
    await fireEvent.press(screen.getByText(t.dev.generate));
    expect(screen.getByTestId('dev-counts').props.children).not.toContain(' 1 pesagem ');
    // o card de dados, na mesma tela, passa a mostrar a pesagem de exemplo de hoje
    expect(screen.queryByLabelText(realWeight)).toBeNull();
    await fireEvent.press(screen.getByText(t.dev.clear));
    // só os dados de exemplo saem: a pesagem real continua
    expect(screen.getByTestId('dev-counts').props.children).toContain('1 pesagem ·');
    expect(screen.getByLabelText(realWeight)).toBeTruthy();
  });

  it('a rota-âncora /scan volta para Hoje', async () => {
    await renderRouter('./src/app', { initialUrl: '/scan' });
    expect(screen).toHavePathname('/');
  });
});
