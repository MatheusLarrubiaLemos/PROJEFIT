import {
  cleanName,
  correctedRow,
  mergeTables,
  parseCell,
  parseTable1,
  parseTable2,
  rawMarker,
  roundTaco,
  validateTaco,
  type Cell,
} from '../parse';

describe('legenda oficial da TACO', () => {
  it('Tr e NA → 0; "*", vazio e "-" → ausente; números com vírgula', () => {
    expect(parseCell('Tr')).toBe(0);
    expect(parseCell(' Tr')).toBe(0);
    expect(parseCell('NA')).toBe(0);
    expect(parseCell('*')).toBeUndefined();
    expect(parseCell(' ')).toBeUndefined();
    expect(parseCell('-')).toBeUndefined();
    expect(parseCell(null)).toBeUndefined();
    expect(parseCell(undefined)).toBeUndefined();
    expect(parseCell('12,5')).toBe(12.5);
    expect(parseCell(3.25)).toBe(3.25);
  });

  it('só corrige o erro de digitação conhecido; outros textos fazem o build falhar', () => {
    expect(parseCell(',0,02')).toBe(0.02);
    expect(() => parseCell(',5')).toThrow('Marcador desconhecido');
    expect(() => parseCell('abc')).toThrow('Marcador desconhecido');
    expect(() => parseCell(Number.NaN)).toThrow('Número inválido');
  });

  it('marcador bruto para a conferência com o PDF', () => {
    expect(rawMarker('Tr')).toBe('Tr');
    expect(rawMarker('*')).toBe('*');
    expect(rawMarker('NA')).toBe('NA');
    expect(rawMarker(' ')).toBe('');
    expect(rawMarker(null)).toBe('');
    expect(rawMarker('0,5')).toBe(0.5);
    expect(rawMarker(7)).toBe(7);
  });

  it('arredonda para as casas do PDF absorvendo ruído de ponto flutuante', () => {
    expect(roundTaco(0.6499999999999999, 1)).toBe(0.7);
    expect(roundTaco(123.53489250000001, 0)).toBe(124);
    expect(roundTaco(0.175, 2)).toBe(0.18);
  });

  it('limpa espaços dos nomes', () => {
    expect(cleanName('  Coco,  verde, cru ')).toBe('Coco, verde, cru');
  });
});

/** Linha da Tabela 1 com 29 colunas (0 = número, 1 = nome). */
function row1(number: number, name: string, values: Record<number, Cell>): Cell[] {
  const row: Cell[] = Array.from({ length: 29 }, () => undefined);
  row[0] = number;
  row[1] = name;
  for (const [col, v] of Object.entries(values)) row[Number(col)] = v;
  return row;
}

describe('leitura das tabelas', () => {
  const table1 = {
    rows: [
      ['Número do', null],
      ['Alimento', 'Descrição dos alimentos'],
      ['Cereais e derivados', 'Cereais e derivados'], // célula mesclada repete o valor
      row1(1, 'Arroz, integral, cozido', { 3: 123.53, 5: 2.588, 7: 'NA', 9: 'Tr', 23: '*' }),
      ['Bebidas', null],
      row1(472, 'Cana, aguardente 1', { 3: 215.66 }),
      ['Legenda', null],
      row1(999, 'depois da legenda', { 3: 1 }),
    ] as Cell[][],
  };

  it('categorias, nutrientes, rodapé de álcool e fim na legenda', () => {
    const foods = parseTable1(table1);
    expect(foods).toHaveLength(2);
    expect(foods[0]).toEqual({
      number: 1,
      name: 'Arroz, integral, cozido',
      category: 'Cereais e derivados',
      per100: { energy_kcal: 124, protein_g: 2.6, cholesterol_mg: 0, fiber_g: 0 },
    });
    expect(foods[1]).toMatchObject({ name: 'Cana, aguardente', category: 'Bebidas' });
    expect(foods[1]?.per100.alcohol_g).toBe(31.1);
  });

  it('alimento antes de qualquer categoria é erro; rodapé de álcool tem de conferir', () => {
    expect(() => parseTable1({ rows: [row1(1, 'X', {})] })).toThrow('sem categoria');
    expect(() => parseTable1({ rows: [['Bebidas', null], row1(472, 'Outro nome', {})] })).toThrow(
      'Rodapé de álcool',
    );
  });

  it('correções do PDF (vale a publicação)', () => {
    const fixed = correctedRow(1, row1(145, 'Pimentão, vermelho, cru', { 22: 86, 23: 43 }));
    expect(fixed[22]).toBe(96);
    expect(fixed[23]).toBe(48);
    const untouched = row1(3, 'Arroz', { 23: 5 });
    expect(correctedRow(1, untouched)).toBe(untouched);
    expect(correctedRow(2, row1(145, 'x', {}))[23]).toBeUndefined();
  });

  it('ácidos graxos: totais e trans = 18:1t + 18:2t (um só isômero conta; nenhum = ausente)', () => {
    const row = (n: number, values: Record<number, Cell>) => {
      const r: Cell[] = Array.from({ length: 25 }, () => undefined);
      r[0] = n;
      for (const [c, v] of Object.entries(values)) r[Number(c)] = v;
      return r;
    };
    const fats = parseTable2({
      rows: [
        row(1, { 2: 0.3, 3: 'Tr', 4: 0.34 }),
        row(2, { 23: 0.89, 24: 0.19 }),
        row(3, { 24: 'Tr' }),
        ['Cereais', null],
      ],
    });
    expect(fats.get(1)).toEqual({ sat_fat_g: 0.3, mono_fat_g: 0, poly_fat_g: 0.3 });
    expect(fats.get(2)?.trans_fat_g).toBe(1.08);
    expect(fats.get(3)?.trans_fat_g).toBe(0);
    const merged = mergeTables(
      [{ number: 1, name: 'A', category: 'C', per100: { energy_kcal: 1 } }],
      fats,
    );
    expect(merged[0]?.per100).toEqual({
      energy_kcal: 1,
      sat_fat_g: 0.3,
      mono_fat_g: 0,
      poly_fat_g: 0.3,
    });
  });
});

describe('validação', () => {
  it('quantidade oficial, números únicos e valores plausíveis', () => {
    const { errors } = validateTaco([
      {
        number: 1,
        name: '',
        category: 'C',
        per100: { energy_kcal: 950, fat_g: 120, protein_g: -1 },
      },
      { number: 1, name: 'B', category: 'C', per100: {} },
    ]);
    expect(errors).toEqual(
      expect.arrayContaining([
        'Esperados 597 alimentos, encontrados 2',
        'Números de alimento repetidos',
        'Alimento 2 ausente',
        'Alimento 1 sem nome',
        'Alimento 1: energia fora de 0–900 kcal (950)',
        'Alimento 1: fat_g acima de 100 g/100 g',
        'Alimento 1: protein_g negativo',
      ]),
    );
  });
});
