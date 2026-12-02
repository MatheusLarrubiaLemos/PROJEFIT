import { linearScale, nearestIndex, niceStep, niceTicks } from '../scales';

describe('escalas dos gráficos', () => {
  it('passos redondos', () => {
    expect(niceStep(10, 4)).toBe(2.5);
    expect(niceStep(3, 4)).toBe(1);
    expect(niceStep(2600, 3)).toBe(1000);
    expect(niceStep(0.7, 4)).toBe(0.2);
  });

  it('marcas cobrem o domínio com valores redondos', () => {
    expect(niceTicks(86.4, 92.1, 4)).toEqual([86, 88, 90, 92, 94]);
    expect(niceTicks(0, 2805, 3)).toEqual([0, 1000, 2000, 3000]);
    expect(niceTicks(90, 90)).toEqual([89, 89.5, 90, 90.5, 91]);
  });

  it('linear e ponto mais próximo', () => {
    const x = linearScale([0, 10], [0, 200]);
    expect(x(5)).toBe(100);
    expect(linearScale([3, 3], [0, 100])(3)).toBe(50);
    expect(nearestIndex([0, 50, 100], 60)).toBe(1);
    expect(nearestIndex([0, 50, 100], 99)).toBe(2);
    expect(nearestIndex([], 10)).toBe(0);
  });
});
