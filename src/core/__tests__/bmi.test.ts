import {
  BMI_CLASSES,
  bmi,
  classifyBmi,
  healthyRangeGap,
  healthyWeightRange,
  isAboveHealthyWeight,
  isWaistToHeightRisk,
  minTargetWeightKg,
  showsElderlyBmiNote,
  waistRisk,
  waistToHeightRatio,
  weightForBmi,
} from '../bmi';

describe('IMC e classificação da OMS', () => {
  it('limites exatos das classes (inferior inclusivo, superior exclusivo)', () => {
    const cases: [number, string][] = [
      [15.99, 'thinness_3'],
      [16, 'thinness_2'],
      [16.99, 'thinness_2'],
      [17, 'thinness_1'],
      [18.49, 'thinness_1'],
      [18.5, 'normal'],
      [24.99, 'normal'],
      [25, 'overweight'],
      [29.99, 'overweight'],
      [30, 'obesity_1'],
      [34.99, 'obesity_1'],
      [35, 'obesity_2'],
      [39.99, 'obesity_2'],
      [40, 'obesity_3'],
      [62, 'obesity_3'],
    ];
    for (const [value, cls] of cases) expect(classifyBmi(value).cls).toBe(cls);
  });

  it('classifica pelo valor NÃO arredondado (24,96 é Peso normal, embora exiba 25,0)', () => {
    const value = 24.96;
    expect(classifyBmi(value).cls).toBe('normal');
    expect(isAboveHealthyWeight(value)).toBe(false);
    expect(isAboveHealthyWeight(25)).toBe(true);
  });

  it('cada classe tem cor (a tela sempre mostra o nome junto; nomes em src/i18n)', () => {
    expect(BMI_CLASSES).toHaveLength(8);
    expect(BMI_CLASSES.map((c) => c.color)).toEqual([
      'blue',
      'blue',
      'light_blue',
      'green',
      'yellow',
      'orange',
      'red',
      'dark_red',
    ]);
  });

  it('entradas inválidas', () => {
    expect(() => bmi(0, 170)).toThrow(RangeError);
    expect(() => bmi(70, -1)).toThrow(RangeError);
    expect(() => classifyBmi(0)).toThrow('IMC inválido');
    expect(() => classifyBmi(Number.NaN)).toThrow('IMC inválido');
  });
});

describe('faixa saudável e peso-meta mínimo', () => {
  it('faixa 18,5 × h² a 24,9 × h²', () => {
    const r = healthyWeightRange(170);
    expect(r.minKg).toBeCloseTo(53.465, 6);
    expect(r.maxKg).toBeCloseTo(71.961, 6);
    expect(weightForBmi(25, 180)).toBeCloseTo(81, 9);
  });

  it('posição segue a classe da OMS: IMC entre 24,9 e 25 está "dentro"', () => {
    expect(healthyRangeGap(80.9, 180)).toEqual({ position: 'within', kg: 0 }); // IMC 24,97
    expect(healthyRangeGap(81, 180).position).toBe('above'); // IMC 25,0
    expect(healthyRangeGap(81, 180).kg).toBeCloseTo(81 - 24.9 * 3.24, 9);
  });

  it('quantos kg faltam para entrar na faixa', () => {
    expect(healthyRangeGap(50, 170)).toEqual({ position: 'below', kg: expect.closeTo(3.465, 6) });
    expect(healthyRangeGap(65, 170)).toEqual({ position: 'within', kg: 0 });
    expect(healthyRangeGap(80, 170).position).toBe('above');
    expect(() => healthyRangeGap(0, 170)).toThrow(RangeError);
  });

  it('mínimo arredondado para cima em 0,1 kg, sem ruído de ponto flutuante', () => {
    expect(minTargetWeightKg(180)).toBe(60.0);
    expect(minTargetWeightKg(170)).toBe(53.5);
    expect(minTargetWeightKg(200)).toBe(74.0); // 18,5 × 4 = 74 exato
  });
});

describe('cintura (OMS) e relação cintura/estatura (NICE)', () => {
  it('pontos de corte por sexo', () => {
    expect(waistRisk('male', 93.9)).toBe('normal');
    expect(waistRisk('male', 94)).toBe('increased');
    expect(waistRisk('male', 102)).toBe('substantially_increased');
    expect(waistRisk('female', 79.9)).toBe('normal');
    expect(waistRisk('female', 80)).toBe('increased');
    expect(waistRisk('female', 88)).toBe('substantially_increased');
    expect(() => waistRisk('female', 0)).toThrow(RangeError);
  });

  it('RCEst ≥ 0,5 indica risco aumentado', () => {
    expect(waistToHeightRatio(90, 180)).toBe(0.5);
    expect(isWaistToHeightRisk(0.5)).toBe(true);
    expect(isWaistToHeightRisk(0.49)).toBe(false);
    expect(() => waistToHeightRatio(90, 0)).toThrow(RangeError);
  });
});

describe('nota do SISVAN para 60+', () => {
  it('aparece a partir dos 60 anos', () => {
    expect(showsElderlyBmiNote(59)).toBe(false);
    expect(showsElderlyBmiNote(60)).toBe(true);
  });
});
