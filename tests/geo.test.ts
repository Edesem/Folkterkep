import { describe, it, expect } from 'vitest';
import {
  checkOverpass,
  simplifyLine,
  osmRiversToGeoJSON,
  featuresInBounds,
  pickCities,
  pickLakes,
  insideMultiPolygon,
} from '../scripts/lib/geo';
import type { Bounds } from '../src/config';

const BOUNDS: Bounds = [
  [16, 45],
  [23, 49],
];

describe('simplifyLine', () => {
  it('drops points that lie within the tolerance of a straight line', () => {
    expect(
      simplifyLine(
        [
          [0, 0],
          [1, 0.001],
          [2, 0],
        ],
        0.01,
      ),
    ).toEqual([
      [0, 0],
      [2, 0],
    ]);
  });
  it('keeps a corner that sticks out beyond the tolerance', () => {
    expect(
      simplifyLine(
        [
          [0, 0],
          [1, 1],
          [2, 0],
        ],
        0.01,
      ),
    ).toEqual([
      [0, 0],
      [1, 1],
      [2, 0],
    ]);
  });
});

describe('checkOverpass', () => {
  it('accepts a complete answer with ways', () => {
    expect(() => checkOverpass({ elements: [{}] })).not.toThrow();
  });
  it('rejects a partial answer that carries a remark', () => {
    expect(() => checkOverpass({ remark: 'runtime error: timeout', elements: [{}] })).toThrow(/remark/);
  });
  it('rejects an empty answer', () => {
    expect(() => checkOverpass({ elements: [] })).toThrow(/no river ways/);
    expect(() => checkOverpass({})).toThrow(/no river ways/);
  });
});

describe('osmRiversToGeoJSON', () => {
  const osm = {
    elements: [
      {
        type: 'way',
        tags: { waterway: 'river', name: 'Mureș', 'name:hu': 'Maros', 'name:en': 'Mureș' },
        geometry: [
          { lat: 46, lon: 22 },
          { lat: 46.5, lon: 22.5 },
        ],
      },
      { type: 'way', tags: { waterway: 'river' }, geometry: [{ lat: 46, lon: 20 }] },
    ],
  };
  it('turns river ways into line features labelled with their Hungarian name', () => {
    const fc = osmRiversToGeoJSON(osm, 0.001);
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].properties).toEqual({ name: 'Maros', local: 'Mureș' });
    expect(fc.features[0].geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [22, 46],
        [22.5, 46.5],
      ],
    });
  });
});

describe('featuresInBounds', () => {
  it('keeps only features that touch the bounds', () => {
    const line = (c: number[][]) => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: c },
    });
    const fc = {
      type: 'FeatureCollection' as const,
      features: [
        line([
          [0, 0],
          [1, 1],
        ]),
        line([
          [10, 40],
          [18, 46],
        ]),
      ],
    };
    expect(featuresInBounds(fc, BOUNDS).features).toHaveLength(1);
  });
});

describe('pickCities', () => {
  const city = (name: string, name_hu: string | null, lon: number, lat: number, pop: number) => ({
    type: 'Feature' as const,
    properties: { NAME: name, NAME_HU: name_hu, POP_MAX: pop },
    geometry: { type: 'Point' as const, coordinates: [lon, lat] },
  });
  const fc = {
    type: 'FeatureCollection' as const,
    features: [
      city('Cluj-Napoca', 'Kolozsvár', 23.6, 46.77, 320000), // outside BOUNDS (lon 23.6)
      city('Oradea', 'Nagyvárad', 21.92, 47.05, 200000),
      city('Tinytown', null, 20, 47, 5000),
      city('Szeged', 'Szeged', 20.15, 46.25, 170000),
    ],
  };
  it('gives the present-day name in the local language, not in English', () => {
    const place = (NAME: string, NAME_EN: string, NAME_HU: string) => ({
      type: 'Feature' as const,
      properties: { NAME, NAME_EN, NAME_HU, POP_MAX: 100000 },
      geometry: { type: 'Point' as const, coordinates: [20, 47] },
    });
    const out = pickCities(
      {
        type: 'FeatureCollection',
        features: [
          place('Tirgu Mures', 'Târgu Mureș', 'Marosvásárhely'),
          place('Belgrade', 'Belgrade', 'Belgrád'),
          place('Vienna', 'Vienna', 'Bécs'),
          place('Bucharest', 'Bucharest', 'Bukarest'),
          place('Klagenfurt', 'Klagenfurt', 'Klagenfurt am Wörthersee'),
        ],
      },
      BOUNDS,
      50000,
    );
    expect(out.features.map((f) => f.properties.local)).toEqual([
      'Târgu Mureș',
      'Beograd',
      'Wien',
      'București',
      'Klagenfurt',
    ]);
    // A Hungarian name that only lengthens the present-day one is not a name of its own.
    expect(out.features[4].properties.name).toBe('Klagenfurt');
  });

  it('keeps large cities inside the bounds with Hungarian and local names', () => {
    const out = pickCities(fc, BOUNDS, 50000);
    expect(out.features.map((f) => f.properties)).toEqual([
      { name: 'Nagyvárad', local: 'Oradea', pop: 200000 },
      { name: 'Szeged', local: 'Szeged', pop: 170000 },
    ]);
  });
});

describe('pickCities outside the kingdom', () => {
  const place = (NAME: string, NAME_EN: string, NAME_HU: string, lon: number) => ({
    type: 'Feature' as const,
    properties: { NAME, NAME_EN, NAME_HU, POP_MAX: 100000 },
    geometry: { type: 'Point' as const, coordinates: [lon, 47] },
  });
  it('adds the English name of a city outside the kingdom, and only there', () => {
    const fc = {
      type: 'FeatureCollection' as const,
      features: [place('Vienna', 'Vienna', 'Bécs', 16.4), place('Oradea', 'Oradea', 'Nagyvárad', 21.9)],
    };
    const out = pickCities(fc, BOUNDS, 50000, ([lon]) => lon > 17);
    expect(out.features.map((f) => f.properties)).toEqual([
      { name: 'Bécs', local: 'Wien', en: 'Vienna', ro: 'Viena', es: 'Vienna', pop: 100000 },
      { name: 'Nagyvárad', local: 'Oradea', pop: 100000 },
    ]);
  });
  it('names it in Spanish from Natural Earth and in Romanian from its exonyms, else the local name', () => {
    const at = (NAME: string, NAME_EN: string, NAME_ES: string) => ({
      type: 'Feature' as const,
      properties: { NAME, NAME_EN, NAME_ES, NAME_HU: null, POP_MAX: 100000 },
      geometry: { type: 'Point' as const, coordinates: [16.4, 47] },
    });
    const fc = {
      type: 'FeatureCollection' as const,
      features: [at('Belgrade', 'Belgrade', 'Belgrado'), at('Graz', 'Graz', ''), at('Lviv', 'Lviv', 'Leópolis')],
    };
    const out = pickCities(fc, BOUNDS, 50000, () => false).features.map((f) => f.properties);
    expect(out.map((p) => [p.ro, p.es])).toEqual([
      ['Belgrad', 'Belgrado'],
      ['Graz', 'Graz'],
      ['Liov', 'Leópolis'],
    ]);
  });
});

describe('insideMultiPolygon', () => {
  // A 10×10 square with a 2×2 hole in the middle, and a second square further east.
  const mp = [
    [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ],
      [
        [4, 4],
        [6, 4],
        [6, 6],
        [4, 6],
        [4, 4],
      ],
    ],
    [
      [
        [20, 0],
        [22, 0],
        [22, 2],
        [20, 2],
        [20, 0],
      ],
    ],
  ];
  it('finds points inside any polygon, but not in its holes or outside', () => {
    expect(insideMultiPolygon([1, 1], mp)).toBe(true);
    expect(insideMultiPolygon([21, 1], mp)).toBe(true);
    expect(insideMultiPolygon([5, 5], mp)).toBe(false);
    expect(insideMultiPolygon([15, 5], mp)).toBe(false);
  });
});

describe('pickLakes', () => {
  const square = (x: number, y: number) => [
    [
      [x, y],
      [x + 0.5, y],
      [x + 0.5, y + 0.2],
      [x, y + 0.2],
      [x, y],
    ],
  ];
  const lake = (name: string | null, name_hu: string | null, x: number, y: number) => ({
    type: 'Feature' as const,
    properties: { name, name_hu },
    geometry: { type: 'Polygon', coordinates: square(x, y) },
  });
  const world = {
    type: 'FeatureCollection' as const,
    features: [lake('Lake Balaton', 'Balaton', 17.5, 46.8), lake('Lake Geneva', 'Genfi-tó', 6.5, 46.4)],
  };
  const europe = {
    type: 'FeatureCollection' as const,
    features: [lake('Lake Balaton', 'Balaton', 17.5, 46.8), lake('Neusiedlersee', 'Fertő', 16.7, 47.8)],
  };

  it('keeps lakes inside the bounds once, labelled in Hungarian, as MultiPolygons', () => {
    const fc = pickLakes([world, europe], BOUNDS, 0.001);
    expect(fc.features.map((f) => f.properties)).toEqual([
      { name: 'Balaton', local: 'Lake Balaton' },
      { name: 'Fertő', local: 'Neusiedlersee' },
    ]);
    expect(fc.features[0].geometry).toEqual({ type: 'MultiPolygon', coordinates: [square(17.5, 46.8)] });
  });
});
