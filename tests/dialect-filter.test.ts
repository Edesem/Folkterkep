// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dialectColors } from '../src/lib/style';
import { getPalette, PALETTES, SHADES_PER_GROUP } from '../src/lib/themes';
import { afterEach, describe, expect, it } from 'vitest';
import {
  firstStillListed,
  idsToToggle,
  renderDialectFilters,
  visibleRegions,
  type FilterListState,
} from '../src/lib/dialect-filter';
import { ISOLATES } from '../src/lib/dialects';
import { setLang } from '../src/lib/i18n';
import type { Village } from '../src/types';

const village = (id: string, dialects: string[]): Village => ({
  id,
  hu: id,
  local: id,
  county: '',
  country: 'HUN',
  lat: 47,
  lon: 19,
  dialects,
  dances: [],
});

// Two Transylvanian sub-regions and one Danubian one have villages; one village has no dialect.
const pool = [
  village('a', ['kalotaszeg']),
  village('b', ['kalotaszeg', 'mezoseg']),
  village('c', ['rabakoz']),
  village('d', []),
];

afterEach(() => setLang('en'));

describe('visibleRegions', () => {
  it('shows the main dialects that have villages when nothing is ticked or open', () => {
    expect(visibleRegions(pool, new Set(), null)).toEqual(new Set(['west', 'east']));
  });

  it("shows an open main dialect's sub-regions with villages instead of its own region", () => {
    expect(visibleRegions(pool, new Set(), 'east')).toEqual(new Set(['west', 'kalotaszeg', 'mezoseg']));
  });

  it('shows every sub-region with villages when all sub-dialects are asked for', () => {
    const pool2 = [...pool, { ...pool[0], id: 'x', dialects: ['north-west'] }];
    const all = visibleRegions(pool2, new Set(), null, true);
    expect(all.has('east')).toBe(false);
    expect([...all].sort()).toEqual([...new Set(pool2.flatMap((v) => v.dialects))].sort());
  });

  it('shows only the ticked sub-regions that still have villages, whatever is open', () => {
    expect(visibleRegions(pool, new Set(['mezoseg', 'gyimes']), 'west')).toEqual(new Set(['mezoseg']));
  });
});

describe('idsToToggle', () => {
  it('changes only the sub-region whose box was clicked', () => {
    expect(idsToToggle({ value: 'mezoseg' }, true, pool)).toEqual(['mezoseg']);
  });

  it("ticks a main dialect's sub-regions that have villages", () => {
    expect(idsToToggle({ group: 'east', value: 'on' }, true, pool)).toEqual(['kalotaszeg', 'mezoseg']);
  });

  it('unticks all of its sub-regions, including ticked ones left without villages', () => {
    expect(idsToToggle({ group: 'east', value: 'on' }, false, pool)).toHaveLength(8);
  });
});

describe('firstStillListed', () => {
  it('returns the first wanted film that is still listed', () => {
    expect(firstStillListed(['f2', 'f3', 'f4'], ['f1', 'f4', 'f3'])).toBe('f3');
  });
  it('returns undefined when none is', () => {
    expect(firstStillListed(['f2'], ['f1'])).toBeUndefined();
    expect(firstStillListed([], ['f1'])).toBeUndefined();
  });
});

describe('renderDialectFilters', () => {
  const state = (over: Partial<FilterListState> = {}): FilterListState => ({
    pool,
    selected: new Set(),
    expanded: new Set(),
    swatchSlot: () => 1,
    ...over,
  });
  const render = (over?: Partial<FilterListState>) => {
    const ul = document.createElement('ul');
    ul.innerHTML = renderDialectFilters(state(over));
    return ul;
  };

  it('lists the main dialects with villages, with their village counts, then the isolates', () => {
    const ul = render();
    const names = [
      ...ul.querySelectorAll(':scope > li > .group-row .dialect-name, :scope > li > .isolates .dialect-name'),
    ];
    expect(names.map((el) => el.textContent)).toEqual([
      'Danubian dialect',
      'Transylvanian dialect',
      'Unclassified villages',
    ]);
    const counts = [...ul.querySelectorAll('.group-label .dialect-count')].map((el) => el.textContent);
    expect(counts).toEqual(['1', '2']);
  });

  it('gives each sub-region swatch its map colour and the motif its region is drawn with', () => {
    const ul = render({ expanded: new Set(['west', 'east']), swatchSlot: (id) => (id === 'kalotaszeg' ? 9 : 2) });
    const swatches = [...ul.querySelectorAll<HTMLElement>('.subs .swatch')];
    expect(swatches.length).toBeGreaterThan(0);
    for (const sw of swatches) {
      const slot = sw.closest('label')!.querySelector('input')!.value === 'kalotaszeg' ? 9 : 2;
      expect(sw.style.getPropertyValue('--swatch')).toBe(dialectColors()[slot]);
      expect(sw.dataset.motif).toBe(getPalette().patternKinds[slot % SHADES_PER_GROUP]);
    }
  });

  it('draws every motif a swatch can carry, in both themes', () => {
    for (const theme of ['archive', 'kekfesto'] as const) {
      const sheet = readFileSync(`src/themes/${theme}.css`, 'utf8');
      for (const kind of PALETTES[theme].patternKinds)
        expect(sheet, `${theme} ${kind}`).toContain(`html[data-theme='${theme}'] .swatch[data-motif='${kind}']`);
    }
  });

  it('says what the counts count, for screen readers and on hover', () => {
    const count = render().querySelector('.group-label .dialect-count')!;
    expect(count.getAttribute('aria-hidden')).toBe('true');
    expect(count.getAttribute('title')).toBe('1 village');
    expect(count.nextElementSibling!.classList.contains('sr-only')).toBe(true);
    expect(count.nextElementSibling!.textContent).toBe('1 village');
  });

  it('explains the unclassified villages in a visible line, not only on hover', () => {
    const iso = render().querySelector('.isolates')!;
    expect(iso.querySelector('.dialect-hint')!.textContent).toBe(
      'Villages whose films the archive gives no dance dialect',
    );
  });

  it('explains the unclassified villages on hover', () => {
    expect(render().querySelector('.isolates')!.getAttribute('title')).toMatch(/no dance dialect/);
  });

  it('lists only sub-regions with villages, plus a ticked one left at 0 so it can be unticked', () => {
    const ul = render({ selected: new Set(['gyimes']) });
    const subs = [...ul.querySelectorAll('#subs-east input')].map((i) => (i as HTMLInputElement).value);
    expect(subs).toEqual(['kalotaszeg', 'mezoseg', 'gyimes']);
  });

  it('collapses sub-regions unless their main dialect is expanded', () => {
    expect(render().querySelector('#subs-east')!.hasAttribute('hidden')).toBe(true);
    const ul = render({ expanded: new Set(['east']) });
    expect(ul.querySelector('#subs-east')!.hasAttribute('hidden')).toBe(false);
    expect(ul.querySelector('[data-group="east"].group-toggle')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('ticks a main dialect when all its listed sub-regions are ticked, and marks it mixed when some are', () => {
    const all = render({ selected: new Set(['kalotaszeg', 'mezoseg']) });
    expect(all.querySelector<HTMLInputElement>('input[data-group="east"]')!.checked).toBe(true);
    const some = render({ selected: new Set(['kalotaszeg']) });
    const box = some.querySelector<HTMLInputElement>('input[data-group="east"]')!;
    expect(box.checked).toBe(false);
    expect(box.hasAttribute('data-mixed')).toBe(true);
  });

  it('leaves out the isolates when no village is one, unless they are ticked', () => {
    const withoutIsolates = pool.filter((v) => v.dialects.length);
    expect(render({ pool: withoutIsolates }).querySelector(`input[value="${ISOLATES}"]`)).toBeNull();
    expect(
      render({ pool: withoutIsolates, selected: new Set([ISOLATES]) }).querySelector(`input[value="${ISOLATES}"]`),
    ).not.toBeNull();
  });

  it('uses the current language', () => {
    setLang('hu');
    expect(render().querySelector('.group-label .dialect-name')!.textContent).toBe('Dunai táncdialektus');
  });
});
