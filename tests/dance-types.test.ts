import { afterEach, describe, expect, it } from 'vitest';
import { filtersToShow, knownTypes, searchDanceTypes, withDanceType } from '../src/lib/dance-types';
import { setLang } from '../src/lib/i18n';
import type { DanceRecord, Village } from '../src/types';

const film = (id: string, type: string | null, extra: Partial<DanceRecord> = {}): DanceRecord => ({
  id,
  name: type ?? 'tánc',
  year: null,
  dialect: null,
  type,
  youtube: null,
  collectors: [],
  ...extra,
});
const village = (hu: string, dances: DanceRecord[], dialects: string[] = []): Village => ({
  id: hu,
  hu,
  local: hu,
  county: 'C',
  country: 'ROU',
  lat: 46,
  lon: 23,
  dialects,
  dances,
});

const pool = [
  village(
    'Méra',
    [film('a', 'legényes', { dialect: 'kalotaszeg' }), film('b', 'csárdás', { dialect: 'kalotaszeg' })],
    ['kalotaszeg'],
  ),
  village(
    'Szék',
    [film('c', 'csárdás', { dialect: 'mezoseg' }), film('d', 'lassú legényes', { dialect: 'mezoseg' })],
    ['mezoseg'],
  ),
  village('Bük', [film('e', 'csárdás'), film('f', 'dance with implement'), film('g', null)]),
];

afterEach(() => setLang('en'));

describe('searchDanceTypes', () => {
  it('finds dance types by name, ignoring accents, most widespread first, with their village counts', () => {
    expect(searchDanceTypes(pool, 'legenyes')).toEqual([
      { type: 'legényes', name: 'legényes', villages: 1 },
      { type: 'lassú legényes', name: 'lassú legényes', villages: 1 },
    ]);
    expect(searchDanceTypes(pool, 'csárd')).toEqual([{ type: 'csárdás', name: 'csárdás', villages: 3 }]);
  });

  it('finds a type by its Hungarian archive name too, and names it in the interface language', () => {
    expect(searchDanceTypes(pool, 'eszköz').map((m) => m.type)).toEqual(['dance with implement']);
    setLang('hu');
    expect(searchDanceTypes(pool, 'implement')[0].name).toBe('eszközös');
  });

  it('leaves out short queries, types no village in the pool has, and films with no type', () => {
    expect(searchDanceTypes(pool, 'cs')).toEqual([]);
    expect(searchDanceTypes(pool, 'verbunk')).toEqual([]);
    expect(searchDanceTypes(pool, 'null')).toEqual([]);
  });

  it('returns at most `limit` types', () => {
    expect(searchDanceTypes(pool, 'legényes', 1)).toHaveLength(1);
  });
});

describe('withDanceType', () => {
  it('keeps every village and film when no type is chosen', () => {
    expect(withDanceType(pool, null)).toBe(pool);
  });

  it('keeps only the films of the type, drops villages without one, and narrows their dialects', () => {
    const out = withDanceType(pool, 'legényes');
    expect(out.map((v) => v.hu)).toEqual(['Méra']);
    expect(out[0].dances.map((d) => d.id)).toEqual(['a']);
    expect(out[0].dialects).toEqual(['kalotaszeg']);
    const csardas = withDanceType(pool, 'csárdás');
    expect(csardas.map((v) => v.hu)).toEqual(['Méra', 'Szék', 'Bük']);
    expect(csardas[2].dialects).toEqual([]);
  });
});

describe('knownTypes', () => {
  it('lists the dance types the films have', () => {
    expect([...knownTypes(pool)].sort()).toEqual(['csárdás', 'dance with implement', 'lassú legényes', 'legényes']);
  });
});

describe('filtersToShow', () => {
  const sound = village('Szászcsávás', [film('h+', 'csárdás'), film('i', 'legényes')]);

  it('keeps the filters when the village has a film that passes both', () => {
    expect(filtersToShow(sound, { audio: true, type: 'csárdás' })).toEqual({ audio: true, type: 'csárdás' });
    expect(filtersToShow(sound, { audio: false, type: null })).toEqual({ audio: false, type: null });
  });

  it('drops the sound filter first, keeping a type the village has', () => {
    expect(filtersToShow(sound, { audio: true, type: 'legényes' })).toEqual({ audio: false, type: 'legényes' });
  });

  it('drops a type the village lacks, keeping the sound filter when it can', () => {
    expect(filtersToShow(sound, { audio: true, type: 'verbunk' })).toEqual({ audio: true, type: null });
    expect(filtersToShow(pool[0], { audio: true, type: 'verbunk' })).toEqual({ audio: false, type: null });
  });
});
