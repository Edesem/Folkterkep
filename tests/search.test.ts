// @vitest-environment happy-dom
import { afterEach, describe, it, expect } from 'vitest';
import { setLang } from '../src/lib/i18n';
import { renderSearchResults, searchVillages } from '../src/lib/search';
import type { Village } from '../src/types';

const v = (hu: string, local = hu): Village => ({
  id: hu,
  hu,
  local,
  county: 'C',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects: [],
  dances: [],
});

describe('searchVillages', () => {
  const all = [v('Szék', 'Sic'), v('Magyarszék'), v('Széki'), v('Méra', 'Mera'), v('Ajak')];
  const names = (q: string, limit?: number) => searchVillages(all, q, limit).map((x) => x.hu);

  it('finds villages whose Hungarian name contains the query', () => {
    expect(names('ajak')).toEqual(['Ajak']);
  });

  it('ignores accents and letter case', () => {
    expect(names('MERA')).toEqual(['Méra']);
  });

  it('finds a village by its present-day name', () => {
    expect(names('sic')).toEqual(['Szék']);
  });

  it('lists exact matches first, then names starting with the query, then the rest', () => {
    expect(names('szek')).toEqual(['Szék', 'Széki', 'Magyarszék']);
  });

  it('puts a Hungarian-name match before an equally good present-day-name match', () => {
    expect(searchVillages([v('Bogártelke', 'Mera'), v('Méra', 'Mera')], 'mera').map((x) => x.hu)).toEqual([
      'Méra',
      'Bogártelke',
    ]);
  });

  it('returns nothing for a blank query', () => {
    expect(names('  ')).toEqual([]);
  });

  it('returns at most `limit` villages', () => {
    expect(names('szek', 2)).toEqual(['Szék', 'Széki']);
  });
});

describe('renderSearchResults', () => {
  const list = (vs: Village[]) => {
    const el = document.createElement('ul');
    el.innerHTML = renderSearchResults(vs);
    return el;
  };
  afterEach(() => setLang('en'));

  it('tells villages of the same name apart by county and film count', () => {
    const dance = { id: 'a', name: 'csárdás', year: null, dialect: null, type: null, youtube: null, collectors: [] };
    const opt = list([
      { ...v('Méra', 'Mera'), county: 'Kolozs', dances: [dance, { ...dance, id: 'b' }] },
    ]).querySelector('[role="option"]')!;
    expect(opt.querySelector('.result-meta')!.textContent).toBe('Kolozs county · 2 films');
    setLang('hu');
    expect(list([{ ...v('Méra'), county: 'Kolozs', dances: [dance] }]).querySelector('.result-meta')!.textContent).toBe(
      'Kolozs vármegye · 1 film',
    );
  });

  it('makes one option per village with its id, Hungarian name, present-day name and country', () => {
    const opts = list([{ ...v('Szék', 'Sic'), country: 'ROU' }]).querySelectorAll('[role="option"]');
    expect(opts).toHaveLength(1);
    expect(opts[0].getAttribute('data-id')).toBe('Szék');
    expect(opts[0].querySelector('.result-name')!.textContent).toBe('Szék');
    expect(opts[0].querySelector('.result-place')!.textContent).toBe('Sic, Romania');
  });

  it('shows only the country when the present-day name is the Hungarian one', () => {
    expect(list([v('Ajak')]).querySelector('.result-place')!.textContent).toBe('Hungary');
  });

  it('names the country in the interface language', () => {
    setLang('hu');
    expect(list([v('Ajak')]).querySelector('.result-place')!.textContent).toBe('Magyarország');
  });

  it('escapes names', () => {
    expect(list([v('<b>x</b>')]).querySelector('b')).toBeNull();
  });

  it('says so when nothing matches', () => {
    const el = list([]);
    expect(el.querySelector('[role="option"]')).toBeNull();
    expect(el.textContent).toContain('No village found');
  });
});
