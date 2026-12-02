import { describe, it, expect } from 'vitest';
import { normalizeName, buildIndex, geocodePlaces, parseGeonamesLine, type GazEntry } from '../scripts/lib/geocode';
import type { Place } from '../scripts/lib/normalize';

const gaz = (name: string, lat: number, lon: number, country = 'HU', alt: string[] = [], pop = 0): GazEntry => ({
  name,
  alt,
  lat,
  lon,
  country,
  pop,
});
const place = (hu: string, local: string, county: string, country = 'HUN'): Place => ({ hu, local, county, country });

describe('normalizeName', () => {
  it('folds case and Hungarian / Romanian diacritics', () => {
    expect(normalizeName('Viştea')).toBe('vistea');
    expect(normalizeName('Viștea')).toBe('vistea');
    expect(normalizeName('Mezőkövesd')).toBe('mezokovesd');
    expect(normalizeName('  Szék  ')).toBe('szek');
  });
});

describe('parseGeonamesLine', () => {
  it('reads populated places and skips other features', () => {
    const row = [
      '123',
      'Viştea',
      'Vistea',
      'Magyarvista,Vistea de Jos',
      '46.8',
      '23.4',
      'P',
      'PPL',
      'RO',
      '',
      '',
      '',
      '',
      '',
      '512',
    ];
    expect(parseGeonamesLine(row.join('\t'))).toEqual({
      name: 'Viştea',
      alt: ['Magyarvista', 'Vistea de Jos'],
      lat: 46.8,
      lon: 23.4,
      country: 'RO',
      pop: 512,
    });
    row[6] = 'H';
    expect(parseGeonamesLine(row.join('\t'))).toBeNull();
  });
});

describe('geocodePlaces', () => {
  it('finds a village by its present-day name within its country', () => {
    const idx = buildIndex([gaz('Viştea', 46.8, 23.4, 'RO'), gaz('Viştea', 45.0, 25.0, 'MD')]);
    const { coords, unresolved } = geocodePlaces([place('Magyarvista', 'Viştea', 'Kolozs', 'ROU')], idx);
    expect(coords.get('Magyarvista|Viştea|ROU')).toEqual({ lat: 46.8, lon: 23.4 });
    expect(unresolved).toEqual([]);
  });

  it('falls back to the Hungarian name via alternate names', () => {
    const idx = buildIndex([gaz('Inucu', 46.9, 23.1, 'RO', ['Inaktelke'])]);
    const { coords } = geocodePlaces([place('Inaktelke', 'Inaktelke', 'Kolozs', 'ROU')], idx);
    expect(coords.get('Inaktelke|Inaktelke|ROU')).toEqual({ lat: 46.9, lon: 23.1 });
  });

  it('picks the namesake nearest to other villages of the same county', () => {
    const idx = buildIndex([
      gaz('Szentistván', 47.77, 20.66), // Borsod
      gaz('Szentistván', 46.0, 18.0), // far away namesake
      gaz('Mezőkövesd', 47.81, 20.57),
    ]);
    const { coords } = geocodePlaces(
      [place('Szentistván', 'Szentistván', 'Borsod'), place('Mezőkövesd', 'Mezőkövesd', 'Borsod')],
      idx,
    );
    expect(coords.get('Szentistván|Szentistván|HUN')).toEqual({ lat: 47.77, lon: 20.66 });
  });

  it('prefers the most populous namesake when nothing else helps', () => {
    const idx = buildIndex([gaz('Szil', 46.0, 18.0, 'HU', [], 10), gaz('Szil', 47.5, 17.0, 'HU', [], 1300)]);
    const { coords } = geocodePlaces([place('Szil', 'Szil', 'Sopron')], idx);
    expect(coords.get('Szil|Szil|HUN')).toEqual({ lat: 47.5, lon: 17.0 });
  });

  it('reports places it cannot find', () => {
    const { coords, unresolved } = geocodePlaces([place('Nincsfalva', 'Nincsfalva', 'Pest')], buildIndex([]));
    expect(coords.size).toBe(0);
    expect(unresolved.map((p) => p.hu)).toEqual(['Nincsfalva']);
  });
});
