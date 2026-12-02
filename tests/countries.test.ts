import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COUNTRIES, GEONAMES_COUNTRIES, iso2Of } from '../src/lib/countries';
import type { Village } from '../src/types';

const villages = JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[];

describe('countries', () => {
  it('names every country in the village data in both languages', () => {
    // A few archive records have no country at all; the panel then shows none.
    for (const iso3 of new Set(villages.map((v) => v.country).filter(Boolean))) {
      expect(COUNTRIES[iso3], iso3).toBeDefined();
      expect(COUNTRIES[iso3].en).toBeTruthy();
      expect(COUNTRIES[iso3].hu).toBeTruthy();
    }
  });

  it('maps the archive alpha-3 codes to GeoNames alpha-2 codes', () => {
    expect(iso2Of('ROU')).toBe('RO');
    expect(iso2Of('SRB')).toBe('RS');
    expect(iso2Of('XXX')).toBeUndefined();
  });

  it('downloads the GeoNames dumps of the countries the villages are in today', () => {
    expect(GEONAMES_COUNTRIES).toEqual(['HU', 'RO', 'SK', 'UA', 'RS', 'HR', 'AT', 'SI']);
  });
});
