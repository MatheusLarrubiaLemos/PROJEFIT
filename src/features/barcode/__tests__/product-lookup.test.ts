import cocaZero from '@/core/__tests__/fixtures/off/coca-zero.json';
import leiteIntegral from '@/core/__tests__/fixtures/off/leite-integral.json';
import margarina from '@/core/__tests__/fixtures/off/margarina.json';
import nescau from '@/core/__tests__/fixtures/off/nescau.json';
import { getFood, getFoodByBarcode, setFavorite } from '@/db/repositories/foods';
import { createTestDb } from '@/db/testing/test-db';
import type { AppDb } from '@/db/types';
import { createFood } from '@/features/foods/save-food';
import { t } from '@/i18n';

import { savePreparedProduct, lookupBarcode } from '../lookup';
import type { OffProduct, OffResult } from '../off-client';
import { firstBrand, foodFromOff, offProductName, offServings, servingLabel } from '../product';

const MARGARINA = '7893000394209';
const NESCAU = '7891000412855';
const product = (fixture: { product: unknown }) => fixture.product as OffProduct;

describe('produto do OFF → alimento (§6.3)', () => {
  it('margarina: nome, marca, porções, NOVA, lupa e imagem', () => {
    expect(foodFromOff(MARGARINA, product(margarina))).toEqual({
      id: `off:${MARGARINA}`,
      source: 'off',
      sourceId: MARGARINA,
      name: 'Margarina Cremosa com Sal',
      brand: 'Qualy',
      barcode: MARGARINA,
      basis: 'g',
      per100: {
        energy_kcal: 720,
        fat_g: 80,
        added_sugars_g: 0,
        sat_fat_g: 24,
        trans_fat_g: 0,
        mono_fat_g: 20,
        poly_fat_g: 37,
        cholesterol_mg: 0,
        selenium_ug: 51,
        vit_a_rae_ug: 450,
        sodium_mg: 600,
      },
      servings: [
        { label: '1 colher de sopa', amount: 10 },
        { label: t.barcode.wholePackage, amount: 500 },
      ],
      novaGroup: 4,
      // "unknown" no OFF
      nutriscore: null,
      anvisaFlags: ['saturated_fat', 'sodium'],
      imageUrl:
        'https://images.openfoodfacts.org/images/products/789/300/039/4209/front_en.18.200.jpg',
    });
  });

  it('bebidas: base mL pela ficha ou pela embalagem; embalagem grande não vira porção', () => {
    const leite = foodFromOff('7898215151708', product(leiteIntegral));
    expect(leite).toMatchObject({ basis: 'ml', nutriscore: 'b' });
    expect(leite?.servings).toEqual([
      { label: t.barcode.serving, amount: 300 },
      { label: t.barcode.wholePackage, amount: 1000 },
    ]);
    // Coca zero: "nutrition_data_per" 100g, mas a embalagem é em litros
    const coca = foodFromOff('7894900701517', product(cocaZero));
    expect(coca?.basis).toBe('ml');
  });

  it('só com valores do preparado: nada como vendido; o preparado vem por 100 mL', () => {
    expect(foodFromOff(NESCAU, product(nescau))).toBeNull();
    const prepared = foodFromOff(NESCAU, product(nescau), 'prepared');
    expect(prepared).toMatchObject({
      id: `off:${NESCAU}`,
      name: t.barcode.preparedName('Achocolatado em pó Nescau'),
      basis: 'ml',
      servings: [],
      nutriscore: 'e',
      anvisaFlags: [],
    });
    expect(prepared?.per100).toMatchObject({ energy_kcal: 86, protein_g: 3.5, sodium_mg: 51 });
  });

  it('campos estranhos do cadastro colaborativo', () => {
    const base = product(margarina);
    const odd = foodFromOff('7890000000000', {
      ...base,
      product_name: '  ',
      product_name_pt: null,
      brands: ' , Outra',
      nova_group: '5',
      nutriscore_grade: ' C ',
      image_front_small_url: 'http://inseguro.example/foto.jpg',
      serving_quantity: '2500',
      quantity: null,
    });
    expect(odd).toMatchObject({
      name: t.barcode.unnamed('7890000000000'),
      brand: null,
      novaGroup: null,
      nutriscore: 'c',
      imageUrl: null,
      servings: [],
    });
    expect(foodFromOff('7890000000000', { ...base, nova_group: '3' })?.novaGroup).toBe(3);
  });

  it('textos auxiliares', () => {
    expect(servingLabel('1 colher de sopa (10 g)')).toBe('1 colher de sopa');
    expect(servingLabel('30 g (2 biscoitos)')).toBe('2 biscoitos');
    expect(servingLabel('200ml')).toBe(t.barcode.serving);
    expect(servingLabel(null)).toBe(t.barcode.serving);
    expect(firstBrand('Yoki, golo')).toBe('Yoki');
    expect(firstBrand('')).toBeNull();
    expect(firstBrand(undefined)).toBeNull();
    expect(offProductName({ product_name: 'Milk', product_name_pt: 'Leite' })).toBe('Leite');
    expect(offProductName({ product_name: 'Milk', product_name_pt: ' ' })).toBe('Milk');
    expect(offProductName({})).toBeNull();
    // porção igual à embalagem não se repete
    expect(offServings({ serving_quantity: 500, quantity: '500 g' }, 'g')).toEqual([
      { label: t.barcode.serving, amount: 500 },
    ]);
    // embalagem em mL num alimento por 100 g: fica de fora
    expect(offServings({ quantity: '200 ml' }, 'g')).toEqual([]);
  });
});

describe('busca pelo código: cache → Open Food Facts (§7.8)', () => {
  let db: AppDb;
  beforeEach(async () => {
    db = await createTestDb();
  });

  const reply = (result: OffResult) => jest.fn(async () => result);

  it('encontrado: grava `off:<código>` e a próxima leitura sai do cache, sem rede', async () => {
    const fetchProduct = reply({ kind: 'found', product: product(margarina) });
    const first = await lookupBarcode(db, MARGARINA, { fetchProduct });
    expect(first).toMatchObject({
      kind: 'found',
      fromCache: false,
      food: { id: `off:${MARGARINA}` },
    });
    expect(getFood(db, `off:${MARGARINA}`)).toMatchObject({ source: 'off', barcode: MARGARINA });

    const again = await lookupBarcode(db, MARGARINA, { fetchProduct });
    expect(again).toMatchObject({ kind: 'found', fromCache: true });
    expect(fetchProduct).toHaveBeenCalledTimes(1);
  });

  it('não encontrado, erro e cadastro incompleto não gravam nada', async () => {
    expect(
      await lookupBarcode(db, MARGARINA, { fetchProduct: reply({ kind: 'not_found' }) }),
    ).toEqual({ kind: 'not_found', ean: MARGARINA });
    expect(
      await lookupBarcode(db, MARGARINA, {
        fetchProduct: reply({ kind: 'error', code: 'offline' }),
      }),
    ).toEqual({ kind: 'error', ean: MARGARINA, code: 'offline' });

    const incomplete = await lookupBarcode(db, NESCAU, {
      fetchProduct: reply({ kind: 'found', product: product(nescau) }),
    });
    expect(incomplete).toMatchObject({
      kind: 'incomplete',
      ean: NESCAU,
      name: 'Achocolatado em pó Nescau',
      brand: 'Nestlé',
      hasPrepared: true,
    });
    const empty = await lookupBarcode(db, NESCAU, {
      fetchProduct: reply({ kind: 'found', product: { product_name: 'Sem tabela' } }),
    });
    expect(empty).toMatchObject({ kind: 'incomplete', name: 'Sem tabela', hasPrepared: false });
    expect(getFoodByBarcode(db, MARGARINA)).toBeUndefined();
    expect(getFoodByBarcode(db, NESCAU)).toBeUndefined();
  });

  it('"Usar os valores do produto preparado" grava a variante preparada', () => {
    expect(savePreparedProduct(db, NESCAU, product(nescau))).toMatchObject({
      id: `off:${NESCAU}`,
      basis: 'ml',
      name: t.barcode.preparedName('Achocolatado em pó Nescau'),
    });
    expect(savePreparedProduct(db, NESCAU, { product_name: 'Sem tabela' })).toBeNull();
  });

  it('mais de um alimento com o código: abre o criado por último, mesmo depois de favoritar', () => {
    jest.useFakeTimers({ now: new Date('2026-12-03T10:00:00Z') });
    try {
      savePreparedProduct(db, NESCAU, product(nescau));
      jest.setSystemTime(new Date('2026-12-03T10:05:00Z'));
      const label = createFood(
        db,
        {
          name: 'Rótulo de teste',
          brand: null,
          basis: 'g',
          // valores de teste (só a ordem importa aqui)
          per100: { energy_kcal: 100, protein_g: 1, carbs_g: 1, fat_g: 1 },
          servings: [],
          barcode: NESCAU,
        },
        'label',
      );
      jest.setSystemTime(new Date('2026-12-03T10:10:00Z'));
      setFavorite(db, `off:${NESCAU}`, true);
      expect(getFoodByBarcode(db, NESCAU)?.id).toBe(label.id);
    } finally {
      jest.useRealTimers();
    }
  });

  it('alimento do rótulo ou feito à mão com o código também é achado no cache', async () => {
    createFood(
      db,
      {
        name: 'Alimento de teste',
        brand: null,
        basis: 'g',
        // valores de teste (só o código de barras importa aqui)
        per100: { energy_kcal: 100, protein_g: 1, carbs_g: 1, fat_g: 1 },
        servings: [],
        barcode: '7890000000000',
      },
      'custom',
    );
    const fetchProduct = reply({ kind: 'not_found' });
    const result = await lookupBarcode(db, '7890000000000', { fetchProduct });
    expect(result).toMatchObject({
      kind: 'found',
      fromCache: true,
      food: { name: 'Alimento de teste' },
    });
    expect(fetchProduct).not.toHaveBeenCalled();
  });
});
