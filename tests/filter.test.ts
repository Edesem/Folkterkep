import { describe, it, expect } from 'vitest';
import {
  boundsOf,
  countFilms,
  countMatching,
  dialectCounts,
  filterVillages,
  hasAudio,
  toGeoJSON,
  withAudioOnly,
} from '../src/lib/filter';
import type { Village } from '../src/types';

const v = (id: string, dialects: string[], n = 1): Village => ({
  id,
  hu: id,
  local: id,
  county: 'C',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects,
  dances: Array.from({ length: n }, (_, i) => ({
    id: `${id}.${i}`,
    name: 'csárdás',
    year: null,
    dialect: dialects[0] ?? null,
    type: null,
    youtube: null,
    collectors: [],
  })),
});

describe('dialectCounts', () => {
  it('counts villages per dialect, most common first then alphabetical', () => {
    expect(dialectCounts([v('a', ['Mezőség']), v('b', ['Kalotaszeg', 'Mezőség']), v('c', ['Bácska'])])).toEqual([
      { name: 'Mezőség', count: 2 },
      { name: 'Bácska', count: 1 },
      { name: 'Kalotaszeg', count: 1 },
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
  it('shows villages without a dialect for the isolates', () => {
    expect(filterVillages(all, new Set(['isolates'])).map((x) => x.id)).toEqual(['c']);
    expect(filterVillages(all, new Set(['isolates', 'Mezőség'])).map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('counts each matching village once', () => {
    const many = [...all, v('d', ['Mezőség', 'Kalotaszeg'])];
    expect(countMatching(many, new Set(['Mezőség', 'Kalotaszeg']))).toBe(3);
    expect(countMatching(many, new Set(['isolates']))).toBe(1);
  });
});

describe('toGeoJSON', () => {
  it('makes one point per village carrying its name and dance count', () => {
    const fc = toGeoJSON([v('Szék', ['Mezőség'], 3)]);
    expect(fc.features[0]).toEqual({
      type: 'Feature',
      properties: { id: 'Szék', name: 'Szék', dances: 3, dialect: 'Mezőség' },
      geometry: { type: 'Point', coordinates: [19, 47] },
    });
  });
});

describe('boundsOf', () => {
  it('returns the box around the given villages', () => {
    const a = { ...v('a', []), lat: 46, lon: 23 };
    const b = { ...v('b', []), lat: 47.5, lon: 22 };
    expect(boundsOf([a, b])).toEqual([
      [22, 46],
      [23, 47.5],
    ]);
  });
  it('returns null for no villages', () => {
    expect(boundsOf([])).toBeNull();
  });
});

describe('hasAudio', () => {
  const d = (id: string, name = 'csárdás') => ({
    id,
    name,
    year: null,
    dialect: null,
    type: null,
    youtube: null,
    collectors: [],
  });
  it('treats a record id ending in "+" as a sound film', () => {
    expect(hasAudio(d('Ft.277.5+'))).toBe(true);
    expect(hasAudio(d('Ft.277.3-4a-c+'))).toBe(true);
  });
  it('treats a film the archive types as a sound film as sound, whatever its id', () => {
    expect(hasAudio({ ...d('Ft.1148.1'), sound: true })).toBe(true);
  });
  it('treats other films as silent', () => {
    expect(hasAudio(d('Ft.234.13'))).toBe(false);
    expect(hasAudio(d('Ft.2+3.1'))).toBe(false);
  });
});

describe('withAudioOnly', () => {
  it('keeps only sound films and drops villages left with none', () => {
    const a = v('a', ['Mezőség'], 3);
    a.dances[1].id = 'a.1+';
    const out = withAudioOnly([a, v('b', ['Kalotaszeg'], 2)]);
    expect(out.map((x) => x.id)).toEqual(['a']);
    expect(out[0].dances.map((x) => x.id)).toEqual(['a.1+']);
    expect(a.dances).toHaveLength(3);
  });
  it('narrows a village to the dialects of its sound films, keeping their order', () => {
    const a = v('a', ['Mezőség', 'Kalotaszeg', 'Bácska'], 3);
    a.dances[0].dialect = 'Mezőség';
    a.dances[1] = { ...a.dances[1], id: 'a.1+', dialect: 'Bácska' };
    a.dances[2] = { ...a.dances[2], id: 'a.2+', dialect: 'Kalotaszeg' };
    expect(withAudioOnly([a])[0].dialects).toEqual(['Kalotaszeg', 'Bácska']);
  });
  it('adds no dialect for a sound film without one', () => {
    const a = v('a', ['Mezőség', 'Kalotaszeg'], 3);
    a.dances[1] = { ...a.dances[1], id: 'a.1+', dialect: null };
    a.dances[2] = { ...a.dances[2], id: 'a.2+', dialect: 'Kalotaszeg' };
    expect(withAudioOnly([a])[0].dialects).toEqual(['Kalotaszeg']);
    const b = v('b', ['Mezőség'], 2);
    b.dances[1] = { ...b.dances[1], id: 'b.1+', dialect: null };
    expect(withAudioOnly([b]).map((x) => [x.id, x.dialects])).toEqual([['b', []]]);
  });
  it('narrows the dialects the same way when every film has sound', () => {
    const a = v('a', ['Mezőség', 'Kalotaszeg'], 2);
    a.dances[0] = { ...a.dances[0], id: 'a.0+', dialect: 'Mezőség' };
    a.dances[1] = { ...a.dances[1], id: 'a.1+', dialect: null };
    expect(withAudioOnly([a])[0].dialects).toEqual(['Mezőség']);
  });
});

describe('countFilms', () => {
  it('counts a film recorded in several villages once', () => {
    const a = v('a', [], 2);
    const b = { ...v('b', [], 1), dances: [...v('b', [], 1).dances, a.dances[0]] };
    expect(countFilms([a, b])).toBe(3);
    expect(countFilms([])).toBe(0);
  });
});
