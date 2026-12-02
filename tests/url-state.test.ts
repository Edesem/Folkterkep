import { describe, it, expect } from 'vitest';
import { parseUrlState, writeUrlState, type UrlState } from '../src/lib/url-state';

const known = new Set(['kalotaszeg', 'mezoseg']);
const types = new Set(['legényes', 'csárdás']);
const empty: UrlState = { village: null, dialects: [], sound: false, type: null, subs: false, film: null };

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
      type: null,
      subs: false,
      film: 'PHWyq2qqiYg',
    });
  });

  it('reads the all-sub-dialects map view', () => {
    expect(parseUrlState('?subs=1', known).subs).toBe(true);
    expect(parseUrlState('?subs=0', known).subs).toBe(false);
  });

  it('reads a dance type the data has, and ignores one it does not', () => {
    expect(parseUrlState('?type=leg%C3%A9nyes', known, types).type).toBe('legényes');
    expect(parseUrlState('?type=tango', known, types).type).toBeNull();
    expect(parseUrlState('?type=legényes', known).type).toBeNull();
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
      type: 'csárdás',
      subs: true,
      film: 'PHWyq2qqiYg',
    });
    expect(q).toBe(
      '?lang=hu&theme=kekfesto&v=Sz%C3%A9k%7CSic%7CROU&d=mezoseg&sound=1&type=cs%C3%A1rd%C3%A1s&subs=1&film=PHWyq2qqiYg',
    );
  });

  it('leaves out what is not set, down to an empty query', () => {
    expect(writeUrlState('?v=x&d=a&sound=1&type=t&subs=1&film=y', empty)).toBe('');
    expect(writeUrlState('?lang=en&film=y', { ...empty, village: 'a' })).toBe('?lang=en&v=a');
  });

  it('round-trips', () => {
    const s: UrlState = {
      village: 'Méra|Mera|ROU',
      dialects: ['kalotaszeg', 'mezoseg'],
      sound: false,
      type: 'legényes',
      subs: true,
      film: 'x-1_Y',
    };
    expect(parseUrlState(writeUrlState('', s), known, types)).toEqual(s);
  });
});
