import { describe, it, expect } from 'vitest';
import { parseUrlState, writeUrlState, type UrlState } from '../src/lib/url-state';

const known = new Set(['kalotaszeg', 'mezoseg']);
const empty: UrlState = { village: null, dialects: [], sound: false, film: null };

describe('parseUrlState', () => {
  it('reads nothing from a plain address', () => {
    expect(parseUrlState('', known)).toEqual(empty);
  });

  it('reads the open village, the dialect filter, the sound filter and the open film', () => {
    const s = parseUrlState('?v=Sz%C3%A9k%7CSic%7CROU&d=kalotaszeg&d=mezoseg&sound=1&film=PHWyq2qqiYg', known);
    expect(s).toEqual({
      village: 'Szék|Sic|ROU',
      dialects: ['kalotaszeg', 'mezoseg'],
      sound: true,
      film: 'PHWyq2qqiYg',
    });
  });

  it('drops dialects the data does not have, and repeats', () => {
    expect(parseUrlState('?d=kalotaszeg&d=nowhere&d=kalotaszeg', known).dialects).toEqual(['kalotaszeg']);
  });

  it('ignores a film without a village, and empty values', () => {
    expect(parseUrlState('?film=abc', known).film).toBeNull();
    expect(parseUrlState('?v=&film=', known)).toEqual(empty);
  });
});

describe('writeUrlState', () => {
  it('writes the state and keeps the other parameters (language, look)', () => {
    const q = writeUrlState('?lang=hu&theme=kekfesto&v=old', {
      village: 'Szék|Sic|ROU',
      dialects: ['mezoseg'],
      sound: true,
      film: 'PHWyq2qqiYg',
    });
    expect(q).toBe('?lang=hu&theme=kekfesto&v=Sz%C3%A9k%7CSic%7CROU&d=mezoseg&sound=1&film=PHWyq2qqiYg');
  });

  it('leaves out what is not set, down to an empty query', () => {
    expect(writeUrlState('?v=x&d=a&sound=1&film=y', empty)).toBe('');
    expect(writeUrlState('?lang=en&film=y', { ...empty, village: 'a' })).toBe('?lang=en&v=a');
  });

  it('round-trips', () => {
    const s: UrlState = { village: 'Méra|Mera|ROU', dialects: ['kalotaszeg', 'mezoseg'], sound: false, film: 'x-1_Y' };
    expect(parseUrlState(writeUrlState('', s), known)).toEqual(s);
  });
});
