import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { IMPORTANT_RIVERS, pickRivers, riverNames, type River } from '../scripts/lib/rivers';

const line = (name: string | null, coordinates: number[][], local: string | null = name) => ({
  type: 'Feature' as const,
  properties: { name, local },
  geometry: { type: 'LineString' as const, coordinates },
});
const fc = (...features: ReturnType<typeof line>[]) => ({ type: 'FeatureCollection' as const, features });

describe('pickRivers', () => {
  const rivers: River[] = [
    { name: 'Maros', local: 'Mureș', match: [{ names: ['Maros', 'Mures'] }], labelAt: [[22.4, 46.6]] },
    { name: 'Tisza', major: true, match: [{ names: ['Tisza'] }, { end: [24, 48] }], labelAt: [[20, 46]] },
    { name: 'Dráva', match: [{ names: ['Mur'], lon: [17, 99] }], labelAt: [[18, 46]] },
    { name: 'Mura', match: [{ names: ['Mur'], lon: [-99, 17] }], labelAt: [[16, 46]] },
  ];

  it('drops rivers that are not on the list', () => {
    const out = pickRivers(
      fc(
        line('Nitra', [
          [18, 48],
          [18.5, 48.5],
        ]),
        line('Mures', [
          [22, 46],
          [23, 47],
        ]),
      ),
      { rivers },
    );
    expect(out.lines.features.map((f) => f.properties)).toEqual([{ name: 'Maros', local: 'Mureș', major: false }]);
  });

  it('recognises an unnamed line by its endpoint, but never a named one', () => {
    const out = pickRivers(
      fc(
        line(null, [
          [24, 48],
          [20, 46],
        ]),
        line('Bârlad', [
          [24, 48],
          [25, 47],
        ]),
      ),
      { rivers, endpoints: true },
    );
    expect(out.lines.features).toHaveLength(1);
    expect(out.lines.features[0].properties).toEqual({ name: 'Tisza', local: null, major: true });
    expect(out.lines.features[0].geometry.coordinates).toEqual([
      [
        [24, 48],
        [20, 46],
      ],
    ]);
  });

  it('matches a rule with both names and an endpoint on either', () => {
    const both: River[] = [{ name: 'Tisza', match: [{ names: ['Tisza'], end: [24, 48] }], labelAt: [[20, 46]] }];
    const out = pickRivers(
      fc(
        line('Tisza', [
          [20, 46],
          [21, 47],
        ]),
        line(null, [
          [24, 48],
          [22, 47],
        ]),
      ),
      { rivers: both, endpoints: true },
    );
    expect(out.lines.features[0].geometry.coordinates).toHaveLength(2);
  });

  it('leaves the endpoint rules off unless asked (they are for Natural Earth only)', () => {
    expect(
      pickRivers(
        fc(
          line(null, [
            [24, 48],
            [20, 46],
          ]),
        ),
        { rivers },
      ).lines.features,
    ).toHaveLength(0);
  });

  it('splits one source line between two rivers by longitude, meeting at the cut', () => {
    const out = pickRivers(
      fc(
        line('Mur', [
          [15, 47],
          [16, 46.5],
          [18, 46],
          [19, 45.5],
        ]),
      ),
      { rivers },
    );
    const byName = Object.fromEntries(out.lines.features.map((f) => [f.properties.name, f.geometry.coordinates]));
    expect(byName['Mura']).toEqual([
      [
        [15, 47],
        [16, 46.5],
        [17, 46.25],
      ],
    ]);
    expect(byName['Dráva']).toEqual([
      [
        [17, 46.25],
        [18, 46],
        [19, 45.5],
      ],
    ]);
  });

  it('puts each label on the river, at the point nearest the hint', () => {
    const out = pickRivers(
      fc(
        line('Maros', [
          [22, 46],
          [22.5, 46.5],
          [23, 47],
        ]),
      ),
      { rivers },
    );
    expect(out.labels.features).toEqual([
      {
        type: 'Feature',
        properties: { name: 'Maros', local: 'Mureș', major: false },
        geometry: { type: 'Point', coordinates: [22.5, 46.5] },
      },
    ]);
  });
});

describe('IMPORTANT_RIVERS', () => {
  it('names each river once and labels it at least once', () => {
    const names = IMPORTANT_RIVERS.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
    for (const r of IMPORTANT_RIVERS) expect(r.labelAt.length).toBeGreaterThan(0);
  });
  it('has names that are safe to put in the Overpass name regex', () => {
    for (const n of riverNames()) expect(n).not.toMatch(/[.*+?^${}()|[\]\\"]/);
    expect(riverNames()).toEqual(expect.arrayContaining(['Duna', 'Bodrog', 'Fekete-Körös', 'Aranyos']));
  });
  it('marks only the Danube and the Tisza as major', () => {
    expect(IMPORTANT_RIVERS.filter((r) => r.major).map((r) => r.name)).toEqual(['Duna', 'Tisza']);
  });
});

describe('built river data', () => {
  const lines = JSON.parse(readFileSync('public/data/rivers.geojson', 'utf8'));
  const labels = JSON.parse(readFileSync('public/data/river-labels.geojson', 'utf8'));
  const listed = new Set(IMPORTANT_RIVERS.map((r) => r.name));

  it('holds only listed rivers, and the main dialect rivers are all there', () => {
    const names = lines.features.map((f: { properties: { name: string } }) => f.properties.name);
    for (const n of names) expect(listed.has(n)).toBe(true);
    for (const n of ['Duna', 'Tisza', 'Maros', 'Szamos', 'Küküllő', 'Olt']) expect(names).toContain(n);
  });
  it('labels every river it draws', () => {
    const labelled = new Set(labels.features.map((f: { properties: { name: string } }) => f.properties.name));
    for (const f of lines.features) expect(labelled.has(f.properties.name)).toBe(true);
  });
});
