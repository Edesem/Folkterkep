import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dialectRegionData, primaryDialect, REGION_RADIUS_KM, type RegionCollection } from '../scripts/lib/regions';
import { MAP_BOUNDS } from '../src/config';
import { DIALECT_GROUPS, groupOf, subregion, toSubregions } from '../src/lib/dialects';
import { dialectCounts, withAudioOnly } from '../src/lib/filter';
import { dialectColors, GROUP_SHADE, SHADES_PER_GROUP } from '../src/lib/style';
import type { FeatureCollection, RegionProps, Village } from '../src/types';

/**
 * Contract between the committed dialect region files and the code. If this fails after a change
 * to src/lib/dialects.ts, the palette in src/lib/style.ts or the sound filter in src/lib/filter.ts,
 * run `npm run data:regions`.
 */
const read = (file: string) =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as FeatureCollection<RegionProps>;
const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
const [[w, s], [e, n]] = MAP_BOUNDS;

/** Villages per region id: by main dialect and by sub-region of the dialect most of their films have. */
function villageCounts(vs: Village[]): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const v of vs) {
    const d = primaryDialect(v.dances);
    if (!d) continue;
    add(d);
    add(groupOf(d)!.id);
  }
  return counts;
}

describe.each([
  { file: 'dialects.geojson', from: villages },
  { file: 'dialects-sound.geojson', from: withAudioOnly(villages) },
])('$file', ({ file, from }) => {
  const props = read(file).features.map((f) => f.properties);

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
      expect(p.color).toBeLessThan(dialectColors().length);
    }
  });

  it('is built from the villages it is for', () => {
    expect(new Map(props.map((p) => [p.dialect, p.villages]))).toEqual(villageCounts(from));
  });

  it('has a region for every dialect the filter lists', () => {
    const ids = new Set(props.map((p) => p.dialect));
    expect(dialectCounts(from).filter((c) => !ids.has(c.name))).toEqual([]);
  });

  it('places every label inside the map bounds', () => {
    for (const { dialect, label } of props) {
      const [lon, lat] = label;
      expect(lon >= w && lon <= e && lat >= s && lat <= n, dialect).toBe(true);
    }
  });
});

it('draws the sound regions from fewer villages than all regions', () => {
  const total = (file: string) =>
    read(file)
      .features.filter((f) => f.properties.group === undefined)
      .reduce((t, f) => t + f.properties.villages, 0);
  expect(total('dialects-sound.geojson')).toBeLessThan(total('dialects.geojson'));
});

it('keeps the sub-region colours of all films in the sound regions where it can (as the pipeline builds them)', () => {
  const all = read('dialects.geojson') as RegionCollection;
  expect(read('dialects-sound.geojson')).toEqual(dialectRegionData(withAudioOnly(villages), REGION_RADIUS_KM, all));
});
