import { describe, it, expect } from 'vitest';
import { searchVillages } from '../src/lib/search';
import type { Village } from '../src/types';

const v = (hu: string, local = hu): Village => ({
  id: hu, hu, local, county: 'C', country: 'HUN', lat: 47, lon: 19, dialects: [], dances: [],
});

describe('searchVillages', () => {
  const all = [v('Szék', 'Sic'), v('Magyarszék'), v('Széki'), v('Méra', 'Mera'), v('Ajak')];
  const names = (q: string, limit?: number) => searchVillages(all, q, limit).map((x) => x.hu);

  it('finds villages whose Hungarian name contains the query', () => {
    expect(names('ajak')).toEqual(['Ajak']);
  });

  it('ignores accents and letter case', () => {
    expect(names('MERA')).toEqual(['Méra']);
  });

  it('finds a village by its present-day name', () => {
    expect(names('sic')).toEqual(['Szék']);
  });

  it('lists exact matches first, then names starting with the query, then the rest', () => {
    expect(names('szek')).toEqual(['Szék', 'Széki', 'Magyarszék']);
  });

  it('returns nothing for a blank query', () => {
    expect(names('  ')).toEqual([]);
  });

  it('returns at most `limit` villages', () => {
    expect(names('szek', 2)).toEqual(['Szék', 'Széki']);
  });
});
