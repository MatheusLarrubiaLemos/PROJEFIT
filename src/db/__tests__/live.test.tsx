import { act, renderHook } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { DbContext } from '../db-context';
import { mutate, useDbQuery } from '../live';
import { addWeight, listWeights } from '../repositories/weights';
import { createTestDb } from '../testing/test-db';

describe('consultas reativas', () => {
  it('refaz a consulta depois de uma escrita via mutate', async () => {
    const db = await createTestDb();
    const wrapper = ({ children }: PropsWithChildren) => (
      <DbContext.Provider value={db}>{children}</DbContext.Provider>
    );
    const { result } = await renderHook(() => useDbQuery((d) => listWeights(d).length), {
      wrapper,
    });
    expect(result.current).toBe(0);
    await act(async () => {
      const added = mutate(db, (d) => addWeight(d, { date: '2026-12-02', weightKg: 90 }));
      expect(added.weightKg).toBe(90);
    });
    expect(result.current).toBe(1);
  });

  it('refaz a consulta quando a chave (parâmetro) muda, sem escrita no banco', async () => {
    const db = await createTestDb();
    addWeight(db, { date: '2026-12-01', weightKg: 90 });
    addWeight(db, { date: '2026-12-02', weightKg: 89 });
    const wrapper = ({ children }: PropsWithChildren) => (
      <DbContext.Provider value={db}>{children}</DbContext.Provider>
    );
    const { result, rerender } = await renderHook(
      ({ date }: { date: string }) =>
        useDbQuery((d) => listWeights(d).filter((w) => w.date === date).length, date),
      { wrapper, initialProps: { date: '2026-12-01' } },
    );
    expect(result.current).toBe(1);
    await rerender({ date: '2026-12-03' });
    expect(result.current).toBe(0);
  });
});
