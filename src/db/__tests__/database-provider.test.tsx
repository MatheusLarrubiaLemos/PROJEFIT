import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { t } from '@/i18n';

import { DatabaseProvider } from '../database-provider';

const mockInit = jest.fn();
jest.mock('../client', () => ({ initDatabase: () => mockInit() }));

describe('DatabaseProvider', () => {
  beforeEach(() => mockInit.mockReset());

  it('mostra "Preparando…" e depois as telas', async () => {
    mockInit.mockResolvedValue({});
    await render(
      <DatabaseProvider>
        <Text>telas</Text>
      </DatabaseProvider>,
    );
    expect(await screen.findByText('telas')).toBeTruthy();
  });

  it('em caso de erro, mostra a mensagem e permite tentar de novo', async () => {
    mockInit.mockRejectedValueOnce(new Error('disco cheio')).mockResolvedValueOnce({});
    await render(
      <DatabaseProvider>
        <Text>telas</Text>
      </DatabaseProvider>,
    );
    expect(await screen.findByText(`${t.database.error}\ndisco cheio`)).toBeTruthy();
    await fireEvent.press(screen.getByText(t.database.retry));
    expect(await screen.findByText('telas')).toBeTruthy();
    expect(mockInit).toHaveBeenCalledTimes(2);
  });
});
