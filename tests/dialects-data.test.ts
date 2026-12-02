import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_BOUNDS } from '../src/config';
import { DIALECT_GROUPS, groupOf, subregion } from '../src/lib/dialects';
import { DIALECT_COLORS, GROUP_SHADE, SHADES_PER_GROUP } from '../src/lib/style';
import type { FeatureCollection, RegionProps } from '../src/types';

/**
 * Contract between the committed public/data/dialects.geojson and the code. If this fails after
 * a change to src/lib/dialects.ts or the palette in src/lib/style.ts, run `npm run data:regions`.
 */
const fc = JSON.parse(readFileSync('public/data/dialects.geojson', 'utf8')) as FeatureCollection<RegionProps>;
const props = fc.features.map((f) => f.properties);
const [[w, s], [e, n]] = MAP_BOUNDS;

describe('dialects.geojson', () => {
  it('has one region per main dialect, in its own colour', () => {
    const mains = props.filter((p) => p.group === undefined);
    expect(mains.map((p) => p.dialect).sort()).toEqual(DIALECT_GROUPS.map((g) => g.id).sort());
    for (const p of mains) {
      const gi = DIALECT_GROUPS.findIndex((g) => g.id === p.dialect);
      expect(p.color, p.dialect).toBe(gi * SHADES_PER_GROUP + GROUP_SHADE);
    }
  });

  it('names only known sub-regions, each under its main dialect and in a shade of its colour', () => {
    for (const p of props.filter((x) => x.group !== undefined)) {
      expect(subregion(p.dialect), p.dialect).toBeDefined();
      expect(p.group, p.dialect).toBe(groupOf(p.dialect)?.id);
      const gi = DIALECT_GROUPS.findIndex((g) => g.id === p.group);
      expect(Math.floor(p.color / SHADES_PER_GROUP), p.dialect).toBe(gi);
      expect(p.color).toBeLessThan(DIALECT_COLORS.length);
    }
  });

  it('places every label inside the map bounds', () => {
    for (const { dialect, label } of props) {
      const [lon, lat] = label;
      expect(lon >= w && lon <= e && lat >= s && lat <= n, dialect).toBe(true);
    }
  });
});
