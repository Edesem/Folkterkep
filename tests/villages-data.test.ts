import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Village } from '../src/types';

/**
 * Contract between the committed public/data/villages.json and the code that reads it. If this
 * fails after a change to scripts/lib/normalize.ts, run `npm run data:scrape` then `npm run data:build`.
 */
const villages = JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[];
const dances = villages.flatMap((v) => v.dances);

describe('villages.json sound films', () => {
  it('stores `sound` only as `true`, never as false or another value', () => {
    const values = new Set(dances.filter((d) => 'sound' in d).map((d) => d.sound));
    expect([...values]).toEqual([true]);
  });

  it('flags many sound films that have no "+" in their id', () => {
    // The archive types about 900 such films "Hangosfilm". A low count means parseDance stopped
    // matching the archive's film type (taxonomy_19) and the flag was silently lost.
    const flagged = dances.filter((d) => d.sound === true && !d.id.endsWith('+'));
    expect(flagged.length).toBeGreaterThan(500);
  });

  it('flags a minority of the films, as most of the archive is silent', () => {
    // Every record has a film type, so flagging by "has any type" would mark all of them.
    const flagged = dances.filter((d) => d.sound === true);
    expect(flagged.length).toBeLessThan(dances.length * 0.6);
  });
});

describe('villages.json places', () => {
  it('has one record per Hungarian village name, so a village is one dot', () => {
    const names = villages.map((v) => v.hu);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('lists no regions as villages', () => {
    expect(villages.filter((v) => ['Orava', 'Spiš'].includes(v.hu))).toEqual([]);
  });
});
