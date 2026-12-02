import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasAudio } from '../src/lib/filter';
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

  it('flags the sound films whose id has no "+" (Ft.1148.1 is typed "Hangosfilm" in the archive)', () => {
    const flagged = dances.filter((d) => d.sound === true && !d.id.endsWith('+'));
    expect(flagged.map((d) => d.id)).toContain('Ft.1148.1');
  });

  it('keeps every "+" film a sound film', () => {
    for (const d of dances.filter((x) => x.id.endsWith('+'))) expect(hasAudio(d), d.id).toBe(true);
  });
});
