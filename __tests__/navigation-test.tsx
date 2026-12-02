import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { t } from '@/i18n';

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

  it('a rota-âncora /scan volta para Hoje', async () => {
    await renderRouter('./src/app', { initialUrl: '/scan' });
    expect(screen).toHavePathname('/');
  });
});
