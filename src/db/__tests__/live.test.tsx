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
});
