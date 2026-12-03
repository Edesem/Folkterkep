// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  addCityLabels,
  addRiverLabels,
  addVillageLabels,
  createMapLabels,
  syncZoom,
  villageLabelPriority,
  type Anchor,
} from '../src/map-labels';
import { LANGS } from '../src/lib/i18n';
import type { CityProps, FeatureCollection, PointGeometry, RiverLabelProps, Village } from '../src/types';

/** Labels placed on a fake map: each element with where and how it was anchored. */
const setup = () => {
  const placed: { el: HTMLElement; at: [number, number]; anchor: Anchor; offset: [number, number] }[] = [];
  const labels = createMapLabels((el, at, anchor, offset) => {
    document.body.append(el);
    placed.push({ el, at, anchor, offset });
  });
  return { labels, placed };
};

/** Give an element a fixed screen box, as the map would after placing it. */
const at = (el: HTMLElement, x: number, y: number, w = 40, h = 12) => {
  el.getBoundingClientRect = () => ({ left: x, top: y, width: w, height: h }) as DOMRect;
};

const village = (id: string, hu: string, films: number, local = hu): Village => ({
  id,
  hu,
  local,
  county: 'C',
  country: 'ROU',
  lat: 46,
  lon: 23,
  dialects: [],
  dances: Array.from({ length: films }, (_, i) => ({
    id: `${id}.${i}`,
    name: 'csárdás',
    year: null,
    dialect: null,
    type: null,
    youtube: null,
    collectors: [],
  })),
});

const points = <P>(props: P[]): FeatureCollection<P, PointGeometry> => ({
  type: 'FeatureCollection',
  features: props.map((properties, i) => ({
    type: 'Feature',
    properties,
    geometry: { type: 'Point', coordinates: [19 + i, 47] },
  })),
});

describe('createMapLabels', () => {
  it('places each label on the map where and how it is asked', () => {
    const { labels, placed } = setup();
    const el = document.createElement('div');
    labels.add(el, 1, [19, 47], 'bottom', [0, -10]);
    expect(placed).toEqual([{ el, at: [19, 47], anchor: 'bottom', offset: [0, -10] }]);
  });

  it('hides the less important of two overlapping labels', () => {
    const { labels } = setup();
    const [big, small, apart] = ['big', 'small', 'apart'].map(() => document.createElement('div'));
    labels.add(big, 10, [0, 0], 'center');
    labels.add(small, 1, [0, 0], 'center');
    labels.add(apart, 1, [0, 0], 'center');
    at(big, 0, 0);
    at(small, 10, 0);
    at(apart, 500, 500);
    labels.declutter();
    expect([big, small, apart].map((el) => el.classList.contains('crowded'))).toEqual([false, true, false]);
  });

  it('lets a hidden label give way, and shows a label again once room is made', () => {
    const { labels } = setup();
    const [big, small] = [document.createElement('div'), document.createElement('div')];
    labels.add(big, 10, [0, 0], 'center');
    labels.add(small, 1, [0, 0], 'center');
    at(big, 0, 0);
    at(small, 10, 0);
    labels.declutter();
    big.hidden = true;
    labels.declutter();
    expect(small.classList.contains('crowded')).toBe(false);
  });
});

describe('createMapLabels with obstacles', () => {
  it("hides every label under an obstacle, such as the open village's tag, however important", () => {
    const tag = document.createElement('div');
    let open = true;
    const labels = createMapLabels(
      (el) => document.body.append(el),
      () => (open ? [tag] : []),
    );
    const [under, apart] = [document.createElement('div'), document.createElement('div')];
    labels.add(under, 1000, [0, 0], 'center');
    labels.add(apart, 1, [0, 0], 'center');
    at(tag, 0, 0, 120, 40);
    at(under, 20, 10);
    at(apart, 500, 500);
    labels.declutter();
    expect([under, apart].map((el) => el.classList.contains('crowded'))).toEqual([true, false]);
    expect(tag.classList.contains('crowded')).toBe(false);
    open = false;
    labels.declutter();
    expect(under.classList.contains('crowded')).toBe(false);
  });
});

describe('addCityLabels', () => {
  it('names each city, marks the big ones and shows a different present-day name below', () => {
    const { labels, placed } = setup();
    addCityLabels(
      labels,
      points<CityProps>([
        { name: 'Kolozsvár', local: 'Cluj-Napoca', pop: 300_000 },
        { name: 'Budapest', local: 'Budapest', pop: 1_700_000 },
      ]),
    );
    expect(placed.map((p) => p.el.querySelector('.city-name')!.textContent)).toEqual(['Kolozsvár', 'Budapest']);
    expect(placed[0].el.querySelector('.city-local')!.textContent).toBe('Cluj-Napoca');
    expect(placed[1].el.querySelector('.city-local')).toBeNull();
    expect(placed[0].el.title).toBe('');
    expect(placed[1].el.classList.contains('city-major')).toBe(true);
    expect(placed[0].anchor).toBe('left');
  });

  it('names a city outside the kingdom in English for the English page, in Hungarian for the Hungarian one', () => {
    const { labels, placed } = setup();
    addCityLabels(
      labels,
      points<CityProps>([
        { name: 'Bécs', local: 'Wien', en: 'Vienna', ro: 'Viena', es: 'Viena', pop: 2_000_000 },
        { name: 'Zágráb', local: 'Zagreb', en: 'Zagreb', pop: 700_000 },
      ]),
    );
    const block = (i: number, lang: string) => placed[i].el.querySelector(`.city-names[data-lang="${lang}"]`)!;
    expect(block(0, 'hu').textContent).toBe('BécsWien');
    expect(block(0, 'en').textContent).toBe('ViennaWien');
    expect(block(0, 'ro').textContent).toBe('VienaWien');
    expect(block(0, 'es').textContent).toBe('VienaWien');
    expect(block(1, 'hu').textContent).toBe('ZágrábZagreb');
    expect(block(1, 'en').querySelector('.city-local')).toBeNull();
  });

  it('escapes city names', () => {
    const { labels, placed } = setup();
    addCityLabels(labels, points<CityProps>([{ name: '<b>x</b>', local: '<i>y</i>', en: '<u>z</u>', pop: 1 }]));
    expect(placed[0].el.querySelector('b, i, u')).toBeNull();
  });
});

describe('addRiverLabels', () => {
  it('names each river and marks the major ones', () => {
    const { labels, placed } = setup();
    addRiverLabels(
      labels,
      points<RiverLabelProps>([
        { name: 'Duna', local: null, major: true },
        { name: 'Szamos', local: null, major: false },
      ]),
    );
    expect(placed.map((p) => p.el.textContent)).toEqual(['Duna', 'Szamos']);
    expect(placed.map((p) => p.el.classList.contains('river-major'))).toEqual([true, false]);
  });
});

describe('addVillageLabels', () => {
  const all = [village('a', 'Szék', 101, 'Sic'), village('b', 'Méra', 57, 'Mera')];

  it('names each village by its Hungarian name, beside its dot', () => {
    const { labels, placed } = setup();
    addVillageLabels(labels, all);
    expect(placed.map((p) => p.el.textContent)).toEqual(['Szék', 'Méra']);
    expect(placed[0].el.classList.contains('village-label')).toBe(true);
    expect(placed[0].at).toEqual([23, 46]);
    expect(placed[0].anchor).toBe('left');
  });

  it('escapes village names', () => {
    const { labels, placed } = setup();
    addVillageLabels(labels, [village('x', '<b>x</b>', 1)]);
    expect(placed[0].el.querySelector('b')).toBeNull();
  });

  it('shows only the labels of the villages shown on the map', () => {
    const { labels, placed } = setup();
    const show = addVillageLabels(labels, all);
    show([all[1]]);
    expect(placed.map((p) => p.el.hidden)).toEqual([true, false]);
    show(all);
    expect(placed.map((p) => p.el.hidden)).toEqual([false, false]);
  });
});

describe('villageLabelPriority', () => {
  it('ranks villages with more films first', () => {
    expect(villageLabelPriority(village('a', 'A', 101))).toBeGreaterThan(villageLabelPriority(village('b', 'B', 3)));
  });

  it('ranks every village above small towns and minor rivers, below the major ones', () => {
    const p = villageLabelPriority(village('a', 'A', 1));
    expect(p).toBeGreaterThan(200); // a town of 200,000 people; a minor river is 120
    expect(villageLabelPriority(village('a', 'A', 150))).toBeLessThan(800); // a major river
  });
});

describe('syncZoom', () => {
  const run = (zooms: number[]) => {
    const body = document.createElement('body');
    let declutters = 0;
    const labels = { add() {}, declutter: () => declutters++ };
    for (const z of zooms) syncZoom(z, body.classList, labels);
    return { body, declutters };
  };

  it('hides small towns below zoom 6.2 and village names below zoom 8', () => {
    expect([...run([5]).body.classList].sort()).toEqual(['villages-far', 'zoomed-out']);
    expect([...run([7]).body.classList]).toEqual(['villages-far']);
    expect([...run([9]).body.classList]).toEqual([]);
  });

  it('declutters as soon as village names appear or go, not on every zoom step', () => {
    expect(run([9, 9.5, 7, 7.5, 8.5, 8.8]).declutters).toBe(2);
  });
});

describe('the city name shown for the page language', () => {
  it("is the page language's own, for each language", () => {
    const css = readFileSync('src/style.css', 'utf8');
    for (const lang of LANGS)
      expect(css).toContain(`html[lang='${lang}'] .city-names[data-lang]:not([data-lang='${lang}'])`);
  });
  it('falls back to English for a city with no name in the page language', () => {
    const { labels, placed } = setup();
    addCityLabels(labels, points<CityProps>([{ name: 'Bécs', local: 'Wien', en: 'Vienna', pop: 1 }]));
    expect(placed[0].el.querySelector('.city-names[data-lang="ro"]')!.textContent).toBe('ViennaWien');
  });
});
