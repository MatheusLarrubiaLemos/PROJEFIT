import { renderHook } from '@testing-library/react-native';

import { useOnce } from '../use-once';

describe('useOnce', () => {
  it('a ação roda só no primeiro toque', async () => {
    const action = jest.fn();
    const { result } = await renderHook(() => useOnce());
    const press = result.current(action);
    press();
    press();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
