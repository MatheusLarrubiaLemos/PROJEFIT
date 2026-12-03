import { createTestDb } from '@/db/testing/test-db';
import { getFood, upsertFood } from '@/db/repositories/foods';
import { t } from '@/i18n';
import type { LabelExtraction } from '@/server/contract';
import rotulo from '@/server/__tests__/fixtures/ai-rotulo-leite-condensado.json';

import {
  draftFromFood,
  draftFromLabel,
  emptyDraft,
  MAX_NAME_LENGTH,
  requiredFor,
  validateDraft,
  type FoodDraft,
} from '../food-draft';
import { createFood, isEditableFood, updateFood } from '../save-food';

const LABEL = rotulo as LabelExtraction;
const CODE = '7898215152002';

function filled(over: Partial<FoodDraft['values']> = {}, rest: Partial<FoodDraft> = {}) {
  const draft = emptyDraft();
  return {
    ...draft,
    name: 'Leite condensado',
    values: {
      ...draft.values,
      energy_kcal: '305',
      carbs_g: '55',
      protein_g: '8',
      fat_g: '6',
      ...over,
    },
    ...rest,
  };
}

describe('rascunho do alimento', () => {
  it('rótulo lido → campos do formulário (vírgula decimal), porção e nutrientes extras', () => {
    const draft = draftFromLabel(LABEL, CODE);
    expect(draft).toEqual({
      name: 'Leite condensado',
      brand: 'Piracanjuba',
      basis: 'g',
      servingLabel: '1 colher de sopa',
      servingAmount: '20',
      values: {
        energy_kcal: '305',
        carbs_g: '55',
        sugars_g: '55',
        added_sugars_g: '45',
        protein_g: '8',
        fat_g: '6',
        sat_fat_g: '4',
        trans_fat_g: '0',
        fiber_g: '0',
        sodium_mg: '125',
      },
      extra: { calcium_mg: 300 },
      barcode: CODE,
    });
    // linha que o rótulo não tem fica vazia (desconhecida), nunca zero
    const semFibra = draftFromLabel(
      { ...LABEL, per_100: { ...LABEL.per_100, fiber_g: null, fat_g: 6.25 } },
      null,
    );
    expect(semFibra.values.fiber_g).toBe('');
    expect(semFibra.values.fat_g).toBe('6,25');
  });

  it('porção fora da faixa ou sem nome', () => {
    expect(draftFromLabel({ ...LABEL, serving_size: null }, null)).toMatchObject({
      servingLabel: '',
      servingAmount: '',
    });
    expect(draftFromLabel({ ...LABEL, serving_size: 0.5 }, null).servingAmount).toBe('');
    expect(
      draftFromLabel({ ...LABEL, serving_size: 26.66, serving_description: ' ' }, null),
    ).toMatchObject({ servingLabel: t.barcode.serving, servingAmount: '26,7' });
  });

  it('válido: números lidos em pt-BR; opcional vazio fica de fora; extras vão junto', () => {
    const result = validateDraft({
      ...filled({ fat_g: '6,5', sodium_mg: '1.250' }),
      name: '  Leite condensado ',
      brand: '  ',
      extra: { calcium_mg: 300 },
      servingLabel: '1 colher de sopa',
      servingAmount: '20',
      barcode: CODE,
    });
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Leite condensado',
        brand: null,
        basis: 'g',
        per100: {
          calcium_mg: 300,
          energy_kcal: 305,
          carbs_g: 55,
          protein_g: 8,
          fat_g: 6.5,
          sodium_mg: 1250,
        },
        servings: [{ label: '1 colher de sopa', amount: 20 }],
        barcode: CODE,
      },
    });
  });

  it('nome comprido vindo de fora cabe no campo (e o rascunho continua válido)', () => {
    const long = `${'Biscoito recheado sabor chocolate com avelã e cobertura '.repeat(2)}(preparado)`;
    expect(long.length).toBeGreaterThan(MAX_NAME_LENGTH);
    const draft = emptyDraft({ name: long, brand: long });
    expect(draft.name).toHaveLength(MAX_NAME_LENGTH);
    expect(draft.brand).toHaveLength(MAX_NAME_LENGTH);
    expect(validateDraft({ ...filled(), name: draft.name }).ok).toBe(true);
  });

  it('correção: só é obrigatório o que o alimento já tinha', () => {
    // margarina no OFF: sem proteína e sem carboidrato
    const per100 = { energy_kcal: 720, fat_g: 80 };
    expect(requiredFor({ per100 })).toEqual(['energy_kcal', 'fat_g']);
    const draft = { ...filled({ carbs_g: '', protein_g: '' }), name: 'Margarina' };
    expect(validateDraft(draft).ok).toBe(false);
    expect(validateDraft(draft, requiredFor({ per100 }))).toMatchObject({
      ok: true,
      value: { per100: { energy_kcal: 305, fat_g: 6 } },
    });
    // o que já existia não pode ser apagado
    expect(
      validateDraft({ ...draft, values: { ...draft.values, fat_g: '' } }, requiredFor({ per100 })),
    ).toMatchObject({ ok: false, errors: { fat_g: t.foodForm.errors.required } });
  });

  it('erros: nome, obrigatórios, número, faixa e porção', () => {
    const empty = validateDraft(emptyDraft());
    expect(empty).toEqual({
      ok: false,
      errors: {
        name: t.foodForm.errors.name,
        energy_kcal: t.foodForm.errors.required,
        carbs_g: t.foodForm.errors.required,
        protein_g: t.foodForm.errors.required,
        fat_g: t.foodForm.errors.required,
      },
    });
    const bad = validateDraft(
      filled(
        { energy_kcal: '901', fat_g: 'muito', sodium_mg: '40001', fiber_g: '-1' },
        { name: 'x'.repeat(81) },
      ),
    );
    expect(bad).toEqual({
      ok: false,
      errors: {
        name: t.foodForm.errors.name,
        energy_kcal: t.foodForm.errors.range('900'),
        fat_g: t.foodForm.errors.number,
        sodium_mg: t.foodForm.errors.range('40.000'),
        fiber_g: t.foodForm.errors.number,
      },
    });
    const errorsOf = (servingLabel: string, servingAmount: string) => {
      const result = validateDraft(filled({}, { servingLabel, servingAmount }));
      return result.ok ? {} : result.errors;
    };
    expect(errorsOf('1 copo', '')).toEqual({ servingAmount: t.foodForm.errors.servingAmount });
    expect(errorsOf('1 copo', '0,5')).toEqual({ servingAmount: t.foodForm.errors.servingAmount });
    expect(errorsOf('1 copo', '2001')).toEqual({ servingAmount: t.foodForm.errors.servingAmount });
    expect(errorsOf('', '200')).toEqual({ servingLabel: t.foodForm.errors.servingLabel });
    expect(validateDraft(filled())).toMatchObject({ ok: true, value: { servings: [] } });
  });
});

describe('gravar e corrigir alimentos', () => {
  it('novo: `label:`/`custom:` com selos da lupa calculados', async () => {
    const db = await createTestDb();
    const result = validateDraft(draftFromLabel(LABEL, CODE));
    if (!result.ok) throw new Error('rascunho inválido');
    const food = createFood(db, result.value, 'label');
    expect(food.id).toMatch(/^label:[0-9a-f-]{36}$/);
    expect(food).toMatchObject({
      source: 'label',
      barcode: CODE,
      // açúcares adicionados 45 g ≥ 15 g/100 g (sólido)
      anvisaFlags: ['added_sugars'],
    });
    expect(createFood(db, result.value, 'custom').id).toMatch(/^custom:/);
  });

  it('correção: mantém origem, NOVA, imagem, favorito e as outras porções', async () => {
    const db = await createTestDb();
    upsertFood(db, {
      id: 'off:7893000394209',
      source: 'off',
      sourceId: '7893000394209',
      name: 'Margarina Cremosa com Sal',
      brand: 'Qualy',
      barcode: '7893000394209',
      basis: 'g',
      per100: { energy_kcal: 720, fat_g: 80, sat_fat_g: 24, sodium_mg: 600 },
      servings: [
        { label: '1 colher de sopa', amount: 10 },
        { label: t.barcode.wholePackage, amount: 500 },
      ],
      novaGroup: 4,
      imageUrl: 'https://images.openfoodfacts.org/x.jpg',
      anvisaFlags: ['saturated_fat', 'sodium'],
      isFavorite: true,
    });
    const food = getFood(db, 'off:7893000394209');
    if (!food) throw new Error('sem alimento');
    expect(isEditableFood(food)).toBe(true);
    expect(isEditableFood({ source: 'taco' })).toBe(false);
    expect(isEditableFood({ source: 'usda' })).toBe(false);
    expect(isEditableFood({ source: 'ai' })).toBe(false);

    const draft = draftFromFood(food);
    expect(draft).toMatchObject({
      servingLabel: '1 colher de sopa',
      servingAmount: '10',
      values: { energy_kcal: '720', sodium_mg: '600', protein_g: '' },
      extra: {},
    });
    // a pessoa completa os macros e corrige o sódio e a porção
    const result = validateDraft({
      ...draft,
      values: { ...draft.values, protein_g: '0', carbs_g: '0', sodium_mg: '500' },
      servingAmount: '12',
    });
    if (!result.ok) throw new Error('rascunho inválido');
    const updated = updateFood(db, food, result.value);
    expect(updated).toMatchObject({
      id: 'off:7893000394209',
      source: 'off',
      sourceId: '7893000394209',
      barcode: '7893000394209',
      novaGroup: 4,
      imageUrl: 'https://images.openfoodfacts.org/x.jpg',
      isFavorite: true,
      servings: [
        { label: '1 colher de sopa', amount: 12 },
        { label: t.barcode.wholePackage, amount: 500 },
      ],
      // sódio 500 mg < 600 mg: sai o selo
      anvisaFlags: ['saturated_fat'],
    });
    expect(updated.per100).toEqual({
      energy_kcal: 720,
      carbs_g: 0,
      protein_g: 0,
      fat_g: 80,
      sat_fat_g: 24,
      sodium_mg: 500,
    });

    // trocar g → mL descarta as outras porções (500 g não vira 500 mL)
    const toMl = updateFood(db, updated, { ...result.value, basis: 'ml' });
    expect(toMl.servings).toEqual([{ label: '1 colher de sopa', amount: 12 }]);
    // porção editada com o mesmo nome de outra: não repete
    const back = updateFood(db, updated, {
      ...result.value,
      servings: [{ label: t.barcode.wholePackage, amount: 400 }],
    });
    expect(back.servings).toEqual([{ label: t.barcode.wholePackage, amount: 400 }]);
  });
});
