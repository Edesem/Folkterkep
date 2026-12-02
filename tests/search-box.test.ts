// @vitest-environment happy-dom
import { beforeEach, describe, it, expect } from 'vitest';
import { createSearchBox } from '../src/search-box';
import type { DialectMatch } from '../src/lib/search';
import type { Village } from '../src/types';

const village = (hu: string): Village => ({
  id: `${hu}-id`,
  hu,
  local: hu,
  county: '',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects: [],
  dances: [],
});
const kalotaszeg: DialectMatch = { id: 'kalotaszeg', name: 'Kalotaszeg', dialects: ['kalotaszeg'], villages: 22 };

describe('createSearchBox', () => {
  let picked: string[];
  const setup = () => {
    document.body.innerHTML = '<input id="search"><ul id="search-results" hidden></ul>';
    picked = [];
    return createSearchBox({
      find: (q) => ({
        villages: q.startsWith('ka') ? [village('Kalotaszentkirály')] : [],
        dialects: q.startsWith('ka') ? [kalotaszeg] : [],
        types: q.startsWith('ka') ? [{ type: 'karikázó', name: 'karikázó', villages: 4 }] : [],
      }),
      pickType: (type) => picked.push(`type ${type}`),
      pickVillage: (id) => picked.push(`village ${id}`),
      pickDialect: (d) => picked.push(`dialect ${d.join(',')}`),
    });
  };
  const input = () => document.getElementById('search') as HTMLInputElement;
  const list = () => document.getElementById('search-results')!;
  const type = (q: string) => {
    input().value = q;
    input().dispatchEvent(new Event('input'));
  };
  const key = (k: string) => input().dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
  beforeEach(() => void setup());

  it('lists results as the user types, the first one active', () => {
    type('kal');
    expect(list().hidden).toBe(false);
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(input().getAttribute('aria-activedescendant')).toBe('search-result-0');
  });

  it('picks the first village with Enter, and the dialect after stepping down to it', () => {
    type('kal');
    key('Enter');
    expect(picked).toEqual(['village Kalotaszentkirály-id']);
    type('kal');
    key('ArrowDown');
    key('Enter');
    expect(picked).toEqual(['village Kalotaszentkirály-id', 'dialect kalotaszeg']);
  });

  it('picks a dance type after the villages and dialects', () => {
    type('kal');
    key('ArrowDown');
    key('ArrowDown');
    key('Enter');
    expect(picked).toEqual(['type karikázó']);
  });

  it('picks a result on click', () => {
    type('kal');
    list().querySelector<HTMLElement>('[data-id] .result-name')!.click();
    expect(picked).toEqual(['village Kalotaszentkirály-id']);
  });

  it('closes on Escape, then clears the box on a second Escape', () => {
    type('kal');
    key('Escape');
    expect(list().hidden).toBe(true);
    key('Escape');
    expect(input().value).toBe('');
  });

  it('clears and closes', () => {
    const box = setup();
    type('kal');
    box.clear();
    expect(input().value).toBe('');
    expect(list().hidden).toBe(true);
  });
});
