import {
  AI_NUTRIENTS,
  driBandForAge,
  driFor,
  DRI_NUTRIENTS,
  DRI_TABLE,
  driValue,
  SODIUM_CDRR_MG,
  SODIUM_WHO_LIMIT_MG,
  ulAlerts,
  upperLimitsFor,
} from '../dri';

describe('faixas de DRI', () => {
  it('18 anos usa 14–18; depois 19–30, 31–50, 51–70, >70', () => {
    expect([18, 19, 30, 31, 50, 51, 70, 71, 95].map(driBandForAge)).toEqual([
      '14-18',
      '19-30',
      '19-30',
      '31-50',
      '31-50',
      '51-70',
      '51-70',
      '71+',
      '71+',
    ]);
    expect(() => driBandForAge(13)).toThrow(RangeError);
    expect(() => driBandForAge(Number.NaN)).toThrow(RangeError);
  });
});

describe('tabelas da §5.5', () => {
  it('24 nutrientes por sexo, 5 faixas cada', () => {
    expect(DRI_NUTRIENTS).toHaveLength(24);
    for (const sex of ['male', 'female'] as const) {
      for (const code of DRI_NUTRIENTS) expect(DRI_TABLE[sex][code]).toHaveLength(5);
    }
  });

  it('valores por sexo e idade (amostra das tabelas)', () => {
    expect(driValue('male', 60, 'vit_b6_mg')).toBe(1.7);
    expect(driValue('male', 75, 'vit_d_ug')).toBe(20);
    expect(driValue('male', 75, 'calcium_mg')).toBe(1200);
    expect(driValue('male', 40, 'magnesium_mg')).toBe(420);
    expect(driValue('male', 25, 'magnesium_mg')).toBe(400);
    expect(driValue('female', 55, 'calcium_mg')).toBe(1200);
    expect(driValue('female', 30, 'iron_mg')).toBe(18);
    expect(driValue('female', 18, 'copper_mg')).toBe(0.89);
    expect(driValue('female', 18, 'choline_mg')).toBe(400);
  });

  it('marca AI vs RDA', () => {
    expect([...AI_NUTRIENTS].sort()).toEqual(
      [
        'choline_mg',
        'manganese_mg',
        'pantothenic_mg',
        'potassium_mg',
        'sodium_mg',
        'vit_k_ug',
      ].sort(),
    );
    const list = driFor('female', 45);
    expect(list).toHaveLength(24);
    expect(list.find((d) => d.code === 'vit_k_ug')).toEqual({
      code: 'vit_k_ug',
      value: 90,
      kind: 'AI',
    });
    expect(list.find((d) => d.code === 'vit_c_mg')?.kind).toBe('RDA');
  });
});

describe('limites superiores (UL) e escopo', () => {
  const ul = (age: number, code: string) => upperLimitsFor(age).find((u) => u.code === code);

  it('adultos e 18 anos (entre parênteses na §5.5)', () => {
    expect(ul(30, 'vit_a_rae_ug')?.value).toBe(3000);
    expect(ul(18, 'vit_a_rae_ug')?.value).toBe(2800);
    expect(ul(18, 'zinc_mg')?.value).toBe(34);
    expect(ul(30, 'iron_mg')?.value).toBe(45);
    expect(ul(18, 'iron_mg')?.value).toBe(45);
  });

  it('cálcio por faixa (3000 aos 18; 2500 até 50; 2000 depois) e fósforo (>70: 3000)', () => {
    expect([18, 30, 50, 51, 80].map((a) => ul(a, 'calcium_mg')?.value)).toEqual([
      3000, 2500, 2500, 2000, 2000,
    ]);
    expect([18, 30, 70, 71].map((a) => ul(a, 'phosphorus_mg')?.value)).toEqual([
      4000, 4000, 4000, 3000,
    ]);
  });

  it('escopos que não alertam pelo diário: vitamina E, niacina, folato, magnésio', () => {
    const noAlert = upperLimitsFor(30)
      .filter((u) => !u.alertFromDiary)
      .map((u) => u.code)
      .sort();
    expect(noAlert).toEqual(['folate_dfe_ug', 'magnesium_mg', 'niacin_mg', 'vit_e_mg'].sort());
    expect(ul(30, 'vit_a_rae_ug')).toMatchObject({
      scope: 'preformed_retinol',
      compareWith: 'retinol_ug',
    });
    expect(ul(30, 'zinc_mg')?.compareWith).toBe('zinc_mg');
  });

  it('alertas respeitam o escopo e ignoram desconhecidos', () => {
    const alerts = ulAlerts(
      {
        vit_a_rae_ug: 5000, // RAE alto, mas o UL é do retinol
        retinol_ug: 3100,
        magnesium_mg: 900, // UL só farmacológico: não alerta
        niacin_mg: 80, // só sintética: não alerta
        iron_mg: 46,
        zinc_mg: 40, // igual ao UL: não passa
      },
      30,
    );
    expect(alerts).toEqual([
      { code: 'vit_a_rae_ug', compareWith: 'retinol_ug', intake: 3100, limit: 3000 },
      { code: 'iron_mg', compareWith: 'iron_mg', intake: 46, limit: 45 },
    ]);
    expect(ulAlerts({ vit_a_rae_ug: 9000 }, 30)).toEqual([]);
  });

  it('sódio: limite da OMS e CDRR informativa', () => {
    expect(SODIUM_WHO_LIMIT_MG).toBe(2000);
    expect(SODIUM_CDRR_MG).toBe(2300);
  });
});
