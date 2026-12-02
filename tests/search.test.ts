// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, it, expect } from 'vitest';
import { setLang } from '../src/lib/i18n';
import { renderSearchResults, searchDialects, searchVillages } from '../src/lib/search';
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

  it('puts the empty-search message and its hint on separate lines, in the same face', () => {
    const li = list([]).querySelector('.no-results')!;
    const parts = [...li.children];
    expect(parts.map((p) => p.className)).toEqual(['no-results-title', 'no-results-hint']);
    expect(parts[0].textContent).toBe('No village found');
    expect(li.querySelector('.result-meta')).toBeNull();
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.no-results-title,\s*\.no-results-hint \{[^}]*display: block;/);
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

describe('searchDialects', () => {
  const at = (hu: string, dialects: string[]) => ({ ...v(hu), id: hu, dialects });
  const pool = [at('Bánffyhunyad', ['kalotaszeg']), at('Méra', ['kalotaszeg']), at('Szék', ['mezoseg'])];

  it('finds a sub-region by its name in either language, ignoring accents, with its village count', () => {
    expect(searchDialects(pool, 'kalotasz')).toEqual([
      { id: 'kalotaszeg', name: 'Kalotaszeg', dialects: ['kalotaszeg'], villages: 2 },
    ]);
    expect(searchDialects(pool, 'mezoseg').map((d) => d.id)).toEqual(['mezoseg']);
  });

  it('finds a main dialect, which stands for its sub-regions that have villages', () => {
    const [d] = searchDialects(pool, 'transylvan');
    expect(d.id).toBe('east');
    expect(d.dialects.sort()).toEqual(['kalotaszeg', 'mezoseg']);
    expect(d.villages).toBe(3);
  });

  it('leaves out dialects without villages and short queries', () => {
    expect(searchDialects(pool, 'gyimes')).toEqual([]);
    expect(searchDialects(pool, 'ka')).toEqual([]);
  });
});

describe('renderSearchResults with dialects', () => {
  it('lists matching dialects after the villages, as options that name the dialect and its villages', () => {
    const el = document.createElement('ul');
    el.innerHTML = renderSearchResults(
      [v('Kalotaszentkirály')],
      [{ id: 'kalotaszeg', name: 'Kalotaszeg', dialects: ['kalotaszeg'], villages: 22 }],
    );
    const opts = [...el.querySelectorAll('[role="option"]')];
    expect(opts.map((o) => o.id)).toEqual(['search-result-0', 'search-result-1']);
    // A village typed in full ("Szék") must not lose Enter to a dialect containing it ("Székelyföld").
    expect(opts[0].getAttribute('data-id')).toBe('Kalotaszentkirály');
    expect(opts[1].getAttribute('data-dialect')).toBe('kalotaszeg');
    expect(opts[1].querySelector('.result-name')!.textContent).toBe('Kalotaszeg');
    expect(opts[1].querySelector('.result-meta')!.textContent).toBe('Dance dialect · 22 villages');
  });

  it('suggests what to try when nothing matches', () => {
    const el = document.createElement('ul');
    el.innerHTML = renderSearchResults([]);
    expect(el.textContent).toMatch(/Hungarian or present-day name, a dance dialect or a dance type/);
  });

  it('lists matching dance types last, as options that name the type and its villages', () => {
    const el = document.createElement('ul');
    el.innerHTML = renderSearchResults(
      [v('Legénd')],
      [{ id: 'kalotaszeg', name: 'Kalotaszeg', dialects: ['kalotaszeg'], villages: 22 }],
      [{ type: 'legényes', name: 'legényes', villages: 50 }],
    );
    const opts = [...el.querySelectorAll('[role="option"]')];
    expect(opts.map((o) => o.id)).toEqual(['search-result-0', 'search-result-1', 'search-result-2']);
    expect(opts[2].getAttribute('data-type')).toBe('legényes');
    expect(opts[2].querySelector('.result-name')!.textContent).toBe('Legényes');
    expect(opts[2].querySelector('.result-meta')!.textContent).toBe('Dance type · 50 villages');
  });

  it('shows a dance type alone without the no-results message', () => {
    const el = document.createElement('ul');
    el.innerHTML = renderSearchResults([], [], [{ type: 'verbunk', name: 'verbunk', villages: 3 }]);
    expect(el.querySelector('.no-results')).toBeNull();
    expect(el.querySelector('[data-type="verbunk"]')).not.toBeNull();
  });
});
