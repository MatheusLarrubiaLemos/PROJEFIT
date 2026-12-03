import taco from '@/data/taco.json';

import {
  createSearchIndex,
  normalizeText,
  preparationsOf,
  scoreTokens,
  search,
  sharesFoodWord,
  tokenize,
  type SearchDoc,
} from '../search';

const docs: SearchDoc[] = taco.foods.map((f) => ({ id: `taco:${f.number}`, name: f.name }));
const index = createSearchIndex(docs);
const top = (query: string, n = 5) => search(index, query, n).map((r) => r.doc.name);

describe('normalização (§6.6)', () => {
  it('minúsculas, sem acentos, sem pontuação', () => {
    expect(normalizeText('Feijão, CARIOCA, cozido!')).toBe('feijao carioca cozido');
    expect(normalizeText('  Pão   de  Queijo ')).toBe('pao de queijo');
  });

  it('remove stopwords e unifica plural simples e gênero do preparo', () => {
    expect(tokenize('pão de queijo com ovos')).toEqual(['pao', 'queijo', 'ovo']);
    expect(tokenize('Batata, inglesa, cozida')).toEqual(['batata', 'inglesa', 'cozido']);
    expect(tokenize('a o e em do da')).toEqual([]);
    expect([...preparationsOf(tokenize('frango frito, cru'))].sort()).toEqual(['cru', 'frito']);
  });
});

describe('pontuação (§6.6)', () => {
  it('0,7 × termos da busca no nome + 0,3 × termos do nome na busca', () => {
    expect(scoreTokens(['arroz'], ['arroz', 'integral'])).toBeCloseTo(0.7 + 0.15, 9);
    expect(scoreTokens(['arroz', 'doce'], ['arroz'])).toBeCloseTo(0.35 + 0.3, 9);
    expect(scoreTokens(['banana'], ['arroz'])).toBe(0);
    expect(scoreTokens([], ['arroz'])).toBe(0);
  });

  it('+0,1 se o preparo bate, −0,2 se conflita', () => {
    const same = scoreTokens(['batata', 'cozido'], ['batata', 'inglesa', 'cozido']);
    expect(same).toBeCloseTo(0.7 + 0.3 * (2 / 3) + 0.1, 9);
    const conflict = scoreTokens(['batata', 'cozido'], ['batata', 'inglesa', 'cru']);
    expect(conflict).toBeCloseTo(0.35 + 0.3 * (1 / 3) - 0.2, 9);
  });
});

describe('palavra do alimento em comum (casamento automático, §7.6)', () => {
  it('só o preparo em comum não basta, embora a pontuação chegue a 0,6', () => {
    const query = tokenize('quinoa cozida');
    const cara = tokenize('Cará, cozido');
    expect(scoreTokens(query, cara)).toBeCloseTo(0.6, 9);
    expect(sharesFoodWord(query, cara)).toBe(false);
    expect(sharesFoodWord(tokenize('arroz cozido'), tokenize('Arroz, tipo 1, cozido'))).toBe(true);
    expect(sharesFoodWord(tokenize('feij'), tokenize('Feijão, carioca, cozido'))).toBe(true);
    expect(sharesFoodWord(tokenize('cozido'), tokenize('Arroz, cozido'))).toBe(false);
  });
});

describe('busca na TACO', () => {
  it('"arroz cozido" encontra o arroz cozido da TACO', () => {
    const names = top('arroz cozido', 3);
    expect(names).toEqual(
      expect.arrayContaining(['Arroz, integral, cozido', 'Arroz, tipo 1, cozido']),
    );
    for (const name of names) expect(name).toMatch(/^Arroz, .*cozido$/);
  });

  it('acentos e maiúsculas não importam', () => {
    expect(top('FEIJAO CARIOCA COZIDO', 1)).toEqual(top('feijão carioca cozido', 1));
    expect(top('feijao carioca cozido', 1)[0]).toBe('Feijão, carioca, cozido');
  });

  it('preparo: "batata cozida" antes da crua', () => {
    const names = top('batata cozida', 10);
    const cozida = names.findIndex((n) => n === 'Batata, inglesa, cozida');
    const crua = names.findIndex((n) => n === 'Batata, inglesa, crua');
    expect(cozida).toBeGreaterThanOrEqual(0);
    expect(crua === -1 || crua > cozida).toBe(true);
  });

  it('plurais do português: pães, limões, nozes, cereais, pastéis', () => {
    expect(tokenize('franceses francês')).toEqual(['france', 'france']);
    expect(tokenize('pães limões nozes cereais pastéis açúcares pudins')).toEqual([
      'pao',
      'limao',
      'noz',
      'cereal',
      'pastel',
      'acucar',
      'pudim',
    ]);
    expect(top('pães', 5).every((name) => /pão/i.test(name))).toBe(true);
    expect(top('pães franceses', 1)[0]).toBe('Pão, trigo, francês');
    expect(top('nozes', 1)[0]).toBe('Noz, crua');
  });

  it('busca parcial enquanto digita ("feij")', () => {
    expect(top('feij', 3).every((n) => n.startsWith('Feijão'))).toBe(true);
  });

  it('busca vazia ou só stopwords não retorna nada; limite respeitado', () => {
    expect(search(index, '   ')).toEqual([]);
    expect(search(index, 'de da do')).toEqual([]);
    expect(search(index, 'arroz', 2)).toHaveLength(2);
    expect(search(index, 'xyzxyz')).toEqual([]);
  });
});

describe('desempate: favoritos, depois recentes', () => {
  it('com a mesma pontuação, favorito vem antes e depois o usado mais recentemente', () => {
    const idx = createSearchIndex<SearchDoc>([
      { id: 'a', name: 'Maçã, crua' },
      { id: 'b', name: 'Maçã, crua', lastUsedAt: '2026-12-01T10:00:00.000Z' },
      { id: 'c', name: 'Maçã, crua', isFavorite: true },
      { id: 'd', name: 'Maçã, crua', lastUsedAt: '2026-12-02T10:00:00.000Z' },
      { id: 'e', name: 'Maçã Fuji, crua', extra: 'Marca X' },
    ]);
    expect(search(idx, 'maçã crua').map((r) => r.doc.id)).toEqual(['c', 'd', 'b', 'a', 'e']);
    expect(search(idx, 'marca x')[0]?.doc.id).toBe('e');
    // a ordem de entrada não importa
    const reversed = createSearchIndex<SearchDoc>([
      { id: 'd', name: 'Maçã, crua', lastUsedAt: '2026-12-02T10:00:00.000Z' },
      { id: 'b', name: 'Maçã, crua', lastUsedAt: '2026-12-01T10:00:00.000Z' },
      { id: 'a', name: 'Maçã, crua' },
    ]);
    expect(search(reversed, 'maçã crua').map((r) => r.doc.id)).toEqual(['d', 'b', 'a']);
    const byRecent = createSearchIndex<SearchDoc>([
      { id: 'old', name: 'Kiwi, cru', lastUsedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'new', name: 'Kiwi, cru', lastUsedAt: '2026-06-01T00:00:00.000Z' },
    ]);
    expect(search(byRecent, 'kiwi').map((r) => r.doc.id)).toEqual(['new', 'old']);
  });
});
