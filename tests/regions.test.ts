import { describe, it, expect } from 'vitest';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import {
  primaryDialect,
  buildDialectRegions,
  assignColors,
  dialectRegionData,
  type DialectPoint,
} from '../scripts/lib/regions';
import { GROUP_SHADE, SHADES_PER_GROUP } from '../src/lib/style';
import type { Village } from '../src/types';

const dance = (dialect: string | null) => ({
  id: 'x',
  name: 'n',
  year: null,
  dialect,
  type: null,
  youtube: null,
  collectors: [],
});

describe('primaryDialect', () => {
  it("is the dialect of most of the village's dances", () => {
    expect(primaryDialect([dance('A'), dance('B'), dance('B'), dance(null)])).toBe('B');
  });
  it('is null when no dance has a dialect', () => {
    expect(primaryDialect([dance(null)])).toBeNull();
  });
});

const pt = (dialect: string | null, lon: number, lat: number): DialectPoint => ({ dialect, lon, lat });
const asMulti = (g: { type: string; coordinates: unknown }): MultiPolygon =>
  (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as MultiPolygon;
const contains = (mp: MultiPolygon, [x, y]: [number, number]) =>
  polygonClipping.intersection(mp, [
    [
      [x - 1e-4, y - 1e-4],
      [x + 1e-4, y - 1e-4],
      [x + 1e-4, y + 1e-4],
      [x - 1e-4, y + 1e-4],
      [x - 1e-4, y - 1e-4],
    ],
  ]).length > 0;

/** Planar area in square degrees (shoelace). */
const area = (mp: MultiPolygon) =>
  mp.reduce(
    (t, poly) =>
      t +
      poly.reduce((u, ring, i) => {
        let a = 0;
        for (let k = 0; k < ring.length - 1; k++) a += ring[k][0] * ring[k + 1][1] - ring[k + 1][0] * ring[k][1];
        return u + (i === 0 ? 1 : -1) * Math.abs(a / 2);
      }, 0),
    0,
  );

describe('buildDialectRegions', () => {
  const points = [pt('A', 20, 47), pt('A', 20.1, 47.05), pt('B', 20.3, 47), pt(null, 20.15, 46.9), pt('C', 23, 46)];
  const fc = buildDialectRegions(points, 20);
  const region = (d: string) => asMulti(fc.features.find((f) => f.properties.dialect === d)!.geometry);

  it('makes one region per dialect, skipping villages without one', () => {
    expect(fc.features.map((f) => f.properties.dialect).sort()).toEqual(['A', 'B', 'C']);
  });

  it('covers each of its own villages', () => {
    expect(contains(region('A'), [20, 47])).toBe(true);
    expect(contains(region('A'), [20.1, 47.05])).toBe(true);
    expect(contains(region('C'), [23, 46])).toBe(true);
  });

  it('never visibly overlaps a neighbouring dialect', () => {
    // Coordinates are rounded to ~1 m, so allow hairline slivers but nothing larger (< 0.01 km²).
    expect(area(polygonClipping.intersection(region('A'), region('B')))).toBeLessThan(1e-6);
  });

  it('places its label on the village nearest the middle of the region', () => {
    const a = fc.features.find((f) => f.properties.dialect === 'A')!;
    expect([
      [20, 47],
      [20.1, 47.05],
    ]).toContainEqual(a.properties.label);
    expect(contains(region('A'), a.properties.label)).toBe(true);
  });

  it('stays within the radius of its villages', () => {
    expect(contains(region('C'), [23, 46.3])).toBe(false); // ~33 km north
    expect(contains(region('C'), [23, 46.1])).toBe(true); // ~11 km north
  });
});

describe('assignColors', () => {
  it('gives touching regions different colours from a fixed palette size', () => {
    const fc = buildDialectRegions([pt('A', 20, 47), pt('B', 20.2, 47), pt('C', 20.1, 47.15), pt('D', 25, 45)], 20);
    const colors = assignColors(fc, 8);
    expect(colors.get('A')).not.toBe(colors.get('B'));
    expect(colors.get('A')).not.toBe(colors.get('C'));
    expect(colors.get('B')).not.toBe(colors.get('C'));
    for (const c of colors.values()) {
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(8);
    }
  });
});

describe('assignColors with confusable pairs', () => {
  it('never gives touching regions a pair of colours that are hard to tell apart', () => {
    const fc = buildDialectRegions([pt('A', 20, 47), pt('B', 20.2, 47)], 20);
    // With 3 colours where 0↔1 and 0↔2 are confusable, A and B must take 1 and 2.
    const colors = assignColors(fc, 3, [
      [0, 1],
      [0, 2],
    ]);
    expect([colors.get('A'), colors.get('B')].sort()).toEqual([1, 2]);
  });
});

describe('dialectRegionData', () => {
  const at = (id: string, dialect: string | null, lon: number, lat: number): Village => ({
    id,
    hu: id,
    local: id,
    county: '',
    country: 'HUN',
    lat,
    lon,
    dialects: dialect ? [dialect] : [],
    dances: [dance(dialect)],
  });
  const villages = [
    at('a', 'kalotaszeg', 23, 46.8),
    at('b', 'mezoseg', 24, 46.8),
    at('c', 'rabakoz', 17.2, 47.6),
    at('d', null, 20, 47),
  ];
  const fc = dialectRegionData(villages, 25);
  const byId = new Map(fc.features.map((f) => [f.properties.dialect, f.properties]));

  it('has a region per main dialect with villages, in its own colour, and no group', () => {
    expect(byId.get('east')).toMatchObject({ villages: 2, color: 2 * SHADES_PER_GROUP + GROUP_SHADE });
    expect(byId.get('east')?.group).toBeUndefined();
    expect(byId.get('west')).toMatchObject({ villages: 1, color: GROUP_SHADE });
    expect(byId.has('central')).toBe(false);
  });

  it('has a region per sub-region with villages, in a shade of its main dialect', () => {
    for (const id of ['kalotaszeg', 'mezoseg']) {
      const p = byId.get(id)!;
      expect(p.group).toBe('east');
      expect(Math.floor(p.color! / SHADES_PER_GROUP)).toBe(2);
    }
    expect(byId.get('rabakoz')).toMatchObject({ group: 'west', villages: 1 });
  });

  it('lists the main dialects first, then the sub-regions', () => {
    expect(fc.features.map((f) => f.properties.group === undefined)).toEqual([true, true, false, false, false]);
  });
});

describe('assignColors with preferred colours', () => {
  it('keeps a preferred colour when it does not clash', () => {
    const fc = buildDialectRegions([pt('A', 20, 47), pt('B', 20.2, 47)], 20);
    const colors = assignColors(
      fc,
      4,
      [],
      new Map([
        ['A', 3],
        ['B', 2],
      ]),
    );
    expect([colors.get('A'), colors.get('B')]).toEqual([3, 2]);
  });
  it('gives up a preferred colour that would clash with a neighbour', () => {
    const fc = buildDialectRegions([pt('A', 20, 47), pt('B', 20.2, 47)], 20);
    const colors = assignColors(
      fc,
      4,
      [],
      new Map([
        ['A', 3],
        ['B', 3],
      ]),
    );
    expect(colors.get('A')).not.toBe(colors.get('B'));
  });
});

describe('dialectRegionData with the colours of another region set', () => {
  it('keeps each sub-region in its colour from that set where it does not clash', () => {
    const v = (id: string, dialect: string, lon: number): Village => ({
      id,
      hu: id,
      local: id,
      county: '',
      country: 'HUN',
      lat: 46.8,
      lon,
      dialects: [dialect],
      dances: [dance(dialect)],
    });
    const full = dialectRegionData([v('a', 'kalotaszeg', 23), v('b', 'mezoseg', 23.3), v('c', 'moldva', 27)], 25);
    const colorOf = (fc: typeof full, d: string) =>
      fc.features.find((f) => f.properties.dialect === d)!.properties.color;
    // Without Mezőség, Kalotaszeg would take the least used shade; it keeps its own instead.
    const sub = dialectRegionData([v('a', 'kalotaszeg', 23), v('c', 'moldva', 27)], 25, full);
    expect(colorOf(sub, 'kalotaszeg')).toBe(colorOf(full, 'kalotaszeg'));
    expect(colorOf(sub, 'moldva')).toBe(colorOf(full, 'moldva'));
  });
});
