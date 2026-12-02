import { describe, it, expect } from 'vitest';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import { historicLayers } from '../scripts/lib/historic';
import type { Bounds } from '../src/config';

// Toy "kingdom": a square, of which the southern strip is the Croatia-Slavonia analogue.
const sq = (w: number, s: number, e: number, n: number) => [
  [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ],
];
const kingdom = { type: 'MultiPolygon' as const, coordinates: [sq(16, 45, 24, 49)] };
const hungaryProper = { type: 'MultiPolygon' as const, coordinates: [sq(16, 46, 24, 49)] };
const BOUNDS: Bounds = [
  [14, 43],
  [27, 50],
];

const asMulti = (g: { type: string; coordinates: unknown }): MultiPolygon =>
  (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as MultiPolygon;
const covers = (g: { type: string; coordinates: unknown }, [x, y]: [number, number]) =>
  polygonClipping.intersection(asMulti(g), [
    [
      [x - 1e-3, y - 1e-3],
      [x + 1e-3, y - 1e-3],
      [x + 1e-3, y + 1e-3],
      [x - 1e-3, y + 1e-3],
      [x - 1e-3, y - 1e-3],
    ],
  ]).length > 0;

describe('historicLayers', () => {
  const fc = historicLayers(kingdom, hungaryProper, BOUNDS);
  const part = (kind: string) => fc.features.find((f) => f.properties.kind === kind)!.geometry;

  it('outlines the whole kingdom', () => {
    expect(covers(part('kingdom'), [20, 47])).toBe(true);
    expect(covers(part('kingdom'), [20, 45.5])).toBe(true);
  });

  it('separates Croatia-Slavonia from Hungary proper', () => {
    expect(covers(part('croatia-slavonia'), [20, 45.5])).toBe(true);
    expect(covers(part('croatia-slavonia'), [20, 47])).toBe(false);
  });

  it('masks everything inside the map bounds but outside the kingdom', () => {
    expect(covers(part('outside'), [15, 47])).toBe(true);
    expect(covers(part('outside'), [26, 44])).toBe(true);
    expect(covers(part('outside'), [20, 47])).toBe(false);
  });
});

describe('historicLayers with imperfect source data', () => {
  it('drops slivers where the two source datasets disagree slightly', () => {
    // Hungary proper's northern edge stops 0.0001° short of the kingdom's: a hairline sliver
    // along the northern border, far from the real Croatia-Slavonia strip in the south.
    const sloppy = { type: 'MultiPolygon' as const, coordinates: [sq(16, 46, 24, 48.9999)] };
    const croatia = historicLayers(kingdom, sloppy, BOUNDS).features.find(
      (f) => f.properties.kind === 'croatia-slavonia',
    )!;
    expect(croatia.geometry.coordinates).toHaveLength(1);
  });
});
