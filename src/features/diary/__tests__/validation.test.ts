import { t } from '@/i18n';

import { parseAmount, validateQuickAdd } from '../validation';

describe('quantidade', () => {
  it('de 1 a 5.000 (g ou mL), com vírgula', () => {
    expect(parseAmount('150')).toBe(150);
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('5001')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('adição rápida', () => {
  const base = { name: '', kcal: '', protein: '', carbs: '', fat: '' };

  it('só kcal: nome padrão e macros desconhecidos', () => {
    expect(validateQuickAdd({ ...base, kcal: '250' })).toEqual({
      ok: true,
      name: t.diary.quickNameDefault,
      nutrients: { energy_kcal: 250 },
    });
  });

  it('com nome e macros (zero conta como valor conhecido)', () => {
    expect(
      validateQuickAdd({ name: ' Bolo ', kcal: '320,5', protein: '4', carbs: '45', fat: '0' }),
    ).toEqual({
      ok: true,
      name: 'Bolo',
      nutrients: { energy_kcal: 320.5, protein_g: 4, carbs_g: 45, fat_g: 0 },
    });
  });

  it('kcal obrigatória e macros dentro da faixa', () => {
    expect(validateQuickAdd(base)).toEqual({ ok: false, errors: { kcal: t.diary.errors.kcal } });
    expect(validateQuickAdd({ ...base, kcal: '200', fat: '2000', carbs: 'x' })).toEqual({
      ok: false,
      errors: { fat: t.diary.errors.macro, carbs: t.diary.errors.macro },
    });
  });
});
