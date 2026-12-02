import { t } from '@/i18n';

import { validateWeightForm } from '../validation';

const base = { date: '2026-12-02', weight: '88,4', waist: '', note: '' };

describe('pesagem', () => {
  it('peso obrigatório; cintura e observação opcionais', () => {
    expect(validateWeightForm(base, '2026-12-02')).toEqual({
      ok: true,
      value: { date: '2026-12-02', weightKg: 88.4, waistCm: null, note: null },
    });
    expect(
      validateWeightForm({ ...base, waist: '101,5', note: '  depois do café ' }, '2026-12-02'),
    ).toEqual({
      ok: true,
      value: { date: '2026-12-02', weightKg: 88.4, waistCm: 101.5, note: 'depois do café' },
    });
  });

  it('erros: data futura, peso fora da faixa, cintura inválida, observação longa', () => {
    expect(
      validateWeightForm(
        { date: '2026-12-03', weight: '12', waist: '20', note: 'x'.repeat(201) },
        '2026-12-02',
      ),
    ).toEqual({
      ok: false,
      errors: {
        date: t.progress.errors.future,
        weight: t.onboarding.errors.weight,
        waist: t.progress.errors.waist,
        note: t.progress.errors.note,
      },
    });
    expect(validateWeightForm({ ...base, weight: '' }, '2026-12-02')).toEqual({
      ok: false,
      errors: { weight: t.onboarding.errors.weight },
    });
    expect(validateWeightForm({ ...base, waist: 'abc' }, '2026-12-02').ok).toBe(false);
    expect(validateWeightForm({ ...base, date: '2026-02-30' }, '2026-12-02')).toEqual({
      ok: false,
      errors: { date: t.progress.errors.invalidDate },
    });
  });
});
