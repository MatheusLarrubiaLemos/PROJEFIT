import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useToday } from '../use-today';

function Probe() {
  return <Text testID="today">{useToday()}</Text>;
}

afterEach(() => jest.useRealTimers());

describe('useToday', () => {
  it('vira o dia à meia-noite sem precisar de outra mudança', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 2, 23, 59, 0) });
    await render(<Probe />);
    expect(screen.getByTestId('today').props.children).toBe('2026-12-02');
    await act(async () => {
      jest.advanceTimersByTime(62_000);
    });
    expect(screen.getByTestId('today').props.children).toBe('2026-12-03');
    // e de novo no dia seguinte (o timer é reagendado)
    await act(async () => {
      jest.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(screen.getByTestId('today').props.children).toBe('2026-12-04');
  });
});
