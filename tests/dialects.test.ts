import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { DIALECT_GROUPS, groupOf, subregionOf, toSubregions } from '../src/lib/dialects';
import type { Village } from '../src/types';

const villages: Village[] = JSON.parse(readFileSync('public/data/villages.json', 'utf8'));

describe('dialect groups', () => {
  it('has the three main dialects with 8, 5 and 8 sub-regions', () => {
    expect(DIALECT_GROUPS.map((g) => [g.id, g.subs.length])).toEqual([
      ['west', 8],
      ['central', 5],
      ['east', 8],
    ]);
  });
  it('places every archive dialect in the data in exactly one sub-region', () => {
    const tags = new Set(
      villages.flatMap((v) => [...v.dialects, ...v.dances.map((d) => d.dialect)]).filter((x): x is string => !!x),
    );
    for (const tag of tags) expect(subregionOf(tag), tag).not.toBeNull();
    const all = DIALECT_GROUPS.flatMap((g) => g.subs.flatMap((s) => s.tags));
    expect(new Set(all).size).toBe(all.length);
  });
  it('merges the archive dialects as agreed', () => {
    expect(subregionOf('north west')).toBe('north-west');
    expect(subregionOf('West Palóc')).toBe('north-west');
    expect(subregionOf('Somogy')).toBe('south-dunantul');
    expect(subregionOf('Slavonian')).toBe('east-dunantul');
    expect(subregionOf('north east')).toBe('north-east');
    expect(subregionOf('Upper Maros')).toBe('marosszek');
    expect(groupOf('marosszek')!.id).toBe('east');
    expect(groupOf('north-east')!.id).toBe('central');
  });
});

describe('toSubregions', () => {
  it('replaces archive dialects with sub-regions, merging duplicates', () => {
    const v: Village = {
      id: 'x',
      hu: 'x',
      local: 'x',
      county: 'C',
      country: 'HUN',
      lat: 0,
      lon: 0,
      dialects: ['South Dunántúl', 'Somogy', 'Unknown'],
      dances: [
        { id: '1', name: 'n', year: null, dialect: 'Somogy', type: null, youtube: null, collectors: [] },
        { id: '2', name: 'n', year: null, dialect: null, type: null, youtube: null, collectors: [] },
      ],
    };
    const [out] = toSubregions([v]);
    expect(out.dialects).toEqual(['south-dunantul']);
    expect(out.dances.map((d) => d.dialect)).toEqual(['south-dunantul', null]);
    expect(v.dialects).toHaveLength(3);
  });
});
