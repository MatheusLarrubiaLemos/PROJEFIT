import { render, screen } from '@testing-library/react-native';

import { t } from '@/i18n';

import { bmiScalePosition, BmiScale, markerLabelPlacement } from '../bmi-scale';
import { foldSlices, MacroDonut, type DonutSlice } from '../macro-donut';

describe('escala de IMC', () => {
  it('posição do marcador: 8 classes, Normal e Sobrepeso com o triplo da largura (total 12)', () => {
    // Sobrepeso começa em 6/12 e ocupa 3/12.
    expect(bmiScalePosition(27.7778)).toBeCloseTo((6 + 3 * ((27.7778 - 25) / 5)) / 12, 9);
    expect(bmiScalePosition(25)).toBeCloseTo(6 / 12, 9);
    expect(bmiScalePosition(18.5)).toBeCloseTo(3 / 12, 9);
    expect(bmiScalePosition(16.5)).toBeCloseTo(1.5 / 12, 9);
    expect(bmiScalePosition(35)).toBeCloseTo(10 / 12, 9);
    expect(bmiScalePosition(10)).toBe(0);
    expect(bmiScalePosition(60)).toBe(1);
  });

  it('rótulo "Você" centrado no marcador, mas sem sair da barra nos extremos', () => {
    expect(markerLabelPlacement(0.5, 300)).toEqual({ left: 90, align: 'center' });
    expect(markerLabelPlacement(0.05, 300)).toEqual({ left: 0, align: 'flex-start' });
    expect(markerLabelPlacement(0.98, 300)).toEqual({ left: 180, align: 'flex-end' });
    expect(markerLabelPlacement(0.5, 100)).toEqual({ left: 0, align: 'flex-start' });
  });

  it('descrição acessível, limites da OMS e nomes dos grupos visíveis', async () => {
    await render(<BmiScale bmi={27.7778} />);
    expect(
      screen.getByLabelText(t.bmi.scaleA11y('27,8', 'Sobrepeso (pré-obesidade)')),
    ).toBeTruthy();
    expect(screen.getByText(t.bmi.you('27,8'))).toBeTruthy();
    for (const limit of ['16', '17', '18,5', '25', '30', '35', '40']) {
      expect(screen.getByText(limit)).toBeTruthy();
    }
    for (const group of Object.values(t.bmi.groups)) expect(screen.getByText(group)).toBeTruthy();
  });
});

describe('rosca de macros', () => {
  const slice = (key: string, value: number): DonutSlice => ({
    key,
    label: key,
    value,
    color: '#000000',
    detail: `${value}`,
  });

  it('no máximo 5 fatias: o resto vira "Outros"', () => {
    const folded = foldSlices(
      [1, 2, 3, 4, 5, 6, 7].map((v) => slice(`s${v}`, v)),
      'Outros',
      '#999999',
    );
    expect(folded).toHaveLength(5);
    expect(folded[4]).toMatchObject({ key: 'others', label: 'Outros', value: 5 + 6 + 7 });
    expect(foldSlices([slice('a', 1)], 'Outros', '#999')).toHaveLength(1);
  });

  it('legenda com nome e valores; descrição acessível; anel interno opcional', async () => {
    await render(
      <MacroDonut
        slices={[slice('Proteína', 25), slice('Carboidrato', 45), slice('Gordura', 30)]}
        inner={[slice('Proteína', 30), slice('Carboidrato', 40), slice('Gordura', 30)]}
        centerValue="2.550"
        centerLabel="kcal"
        accessibilityLabel="Distribuição"
      />,
    );
    expect(screen.getByLabelText('Distribuição')).toBeTruthy();
    expect(screen.getByText('2.550')).toBeTruthy();
    expect(screen.getAllByText(/Carboidrato/).length).toBeGreaterThan(0);
  });

  it('sem energia: só o anel de fundo', async () => {
    await render(
      <MacroDonut
        slices={[slice('Proteína', 0)]}
        centerValue="0"
        centerLabel="kcal"
        accessibilityLabel="Vazio"
      />,
    );
    expect(screen.getByLabelText('Vazio')).toBeTruthy();
  });
});
