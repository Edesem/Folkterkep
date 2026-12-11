import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHiddenFilms } from '../scripts/lib/hidden-films';
import type { Village } from '../src/types';

const villages = JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[];
const hidden = parseHiddenFilms(JSON.parse(readFileSync('data/hidden-films.json', 'utf8')));

describe('parseHiddenFilms', () => {
  it('returns the YouTube ids of a list of {id, reason} entries', () => {
    expect(parseHiddenFilms([{ id: 'abc', reason: 'private' }])).toEqual(['abc']);
  });

  it('rejects anything that is not a list of entries with an id and a reason', () => {
    expect(() => parseHiddenFilms({})).toThrow();
    expect(() => parseHiddenFilms([{ id: 'abc' }])).toThrow();
    expect(() => parseHiddenFilms([{ id: '', reason: 'private' }])).toThrow();
  });

  it('rejects a duplicate id', () => {
    const e = { id: 'abc', reason: 'private' };
    expect(() => parseHiddenFilms([e, e])).toThrow(/abc/);
  });
});

describe('data/hidden-films.json', () => {
  it('is a valid list', () => {
    expect(Array.isArray(hidden)).toBe(true);
  });

  it('lists no film that is still in villages.json (run `npm run data:build`)', () => {
    const shown = new Set(villages.flatMap((v) => v.dances.map((d) => d.youtube)));
    expect(hidden.filter((id) => shown.has(id))).toEqual([]);
  });
});
