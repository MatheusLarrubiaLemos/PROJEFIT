import { portionRows } from '../portion-rows';

describe('tabela da porção', () => {
  it('só nutrientes conhecidos, na ordem do catálogo, com % da meta quando houver', () => {
    const rows = portionRows(
      { sodium_mg: 324, energy_kcal: 150, protein_g: 4, sugars_g: 2 },
      {
        energy_kcal: { value: 2550, kind: 'target' },
        protein_g: { value: 159, kind: 'min' },
        sodium_mg: { value: 2000, kind: 'max' },
      },
    );
    expect(rows.map((r) => [r.label, r.value, r.pct])).toEqual([
      ['Energia', '150 kcal', '6% da meta'],
      ['Proteína', '4 g', '3% da meta'],
      ['Açúcares totais', '2,0 g', null],
      ['Sódio', '324 mg', '16% do limite'],
    ]);
  });
});
