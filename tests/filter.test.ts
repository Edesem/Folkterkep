import { describe, it, expect } from 'vitest';
import { boundsOf, dialectCounts, filterVillages, toGeoJSON } from '../src/lib/filter';
import type { Village } from '../src/types';

const v = (id: string, dialects: string[], n = 1): Village => ({
  id, hu: id, local: id, county: 'C', country: 'HUN', lat: 47, lon: 19, dialects,
  dances: Array.from({ length: n }, (_, i) => ({ id: `${id}.${i}`, name: 'csárdás', year: null, dialect: dialects[0] ?? null, type: null, youtube: null, collectors: [] })),
});

describe('dialectCounts', () => {
  it('counts villages per dialect, most common first then alphabetical', () => {
    expect(dialectCounts([v('a', ['Mezőség']), v('b', ['Kalotaszeg', 'Mezőség']), v('c', ['Bácska'])])).toEqual([
      { name: 'Mezőség', count: 2 }, { name: 'Bácska', count: 1 }, { name: 'Kalotaszeg', count: 1 },
    ]);
  });
});

describe('filterVillages', () => {
  const all = [v('a', ['Mezőség']), v('b', ['Kalotaszeg']), v('c', [])];
  it('shows every village when no dialect is selected', () => {
    expect(filterVillages(all, new Set())).toHaveLength(3);
  });
  it('shows villages with any selected dialect', () => {
    expect(filterVillages(all, new Set(['Kalotaszeg', 'Mezőség'])).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('toGeoJSON', () => {
  it('makes one point per village carrying its name and dance count', () => {
    const fc = toGeoJSON([v('Szék', ['Mezőség'], 3)]);
    expect(fc.features[0]).toEqual({
      type: 'Feature', id: 0,
      properties: { id: 'Szék', name: 'Szék', dances: 3, dialect: 'Mezőség' },
      geometry: { type: 'Point', coordinates: [19, 47] },
    });
  });
});

describe('boundsOf', () => {
  it('returns the box around the given villages', () => {
    const a = { ...v('a', []), lat: 46, lon: 23 };
    const b = { ...v('b', []), lat: 47.5, lon: 22 };
    expect(boundsOf([a, b])).toEqual([[22, 46], [23, 47.5]]);
  });
  it('returns null for no villages', () => {
    expect(boundsOf([])).toBeNull();
  });
});
