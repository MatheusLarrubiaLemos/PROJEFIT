import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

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

  it.each([
    ['/progresso', t.placeholders.progress],
    ['/nutrientes', t.placeholders.nutrients],
    ['/perfil', t.placeholders.profile],
  ])('abre a aba %s', async (url, description) => {
    await renderRouter('./src/app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(screen.getAllByText(description).length).toBeGreaterThan(0);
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
    await fireEvent.press(screen.getByText(t.dev.generate));
    expect(screen.getByTestId('dev-counts').props.children).not.toContain(' 0 pesagens');
    await fireEvent.press(screen.getByText(t.dev.clear));
    expect(screen.getByTestId('dev-counts').props.children).toContain('0 pesagens');
  });

  it('a rota-âncora /scan volta para Hoje', async () => {
    await renderRouter('./src/app', { initialUrl: '/scan' });
    expect(screen).toHavePathname('/');
  });
});
