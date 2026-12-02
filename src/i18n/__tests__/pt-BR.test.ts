import { BMI_CLASSES } from '@/core/bmi';
import { NUTRIENT_CODES } from '@/core/nutrients';

import { plural, ptBR } from '../pt-BR';

describe('textos de domínio em pt-BR', () => {
  it('nomes das classes de IMC da OMS (§5.1)', () => {
    expect(BMI_CLASSES.map((c) => ptBR.bmiClasses[c.cls])).toEqual([
      'Magreza grau III',
      'Magreza grau II',
      'Magreza grau I',
      'Peso normal',
      'Sobrepeso (pré-obesidade)',
      'Obesidade grau I',
      'Obesidade grau II',
      'Obesidade grau III',
    ]);
  });

  it('todo nutriente do catálogo tem nome', () => {
    for (const code of NUTRIENT_CODES) expect(ptBR.nutrients[code].length).toBeGreaterThan(0);
  });

  it('selos da ANVISA e níveis de atividade', () => {
    expect(ptBR.anvisa).toEqual({
      added_sugars: 'ALTO EM AÇÚCAR ADICIONADO',
      saturated_fat: 'ALTO EM GORDURA SATURADA',
      sodium: 'ALTO EM SÓDIO',
    });
    expect(ptBR.activityLevels.very_active.label).toBe('Muito ativo');
    expect(ptBR.activityLevels.low_active.description).toContain('Caminhadas');
  });
});

describe('plural', () => {
  it('singular só para 1', () => {
    expect(plural(1, 'pesagem', 'pesagens')).toBe('1 pesagem');
    expect(plural(0, 'pesagem', 'pesagens')).toBe('0 pesagens');
    expect(plural(42, 'item', 'itens')).toBe('42 itens');
  });
});
