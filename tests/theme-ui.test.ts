// @vitest-environment happy-dom
import { afterEach, describe, it, expect } from 'vitest';
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { initTheme, restyleMap } from '../src/theme-ui';
import { getPalette, setTheme } from '../src/lib/themes';

const SWITCH = `<div id="theme-switch">
  <button type="button" data-look="archive"></button>
  <button type="button" data-look="kekfesto"></button>
</div>`;

const pressed = () => [...document.querySelectorAll('#theme-switch button')].map((b) => b.getAttribute('aria-pressed'));

describe('initTheme', () => {
  afterEach(() => {
    setTheme('archive');
    localStorage.clear();
    history.replaceState(null, '', '/');
  });

  const setup = () => {
    document.body.innerHTML = SWITCH;
    let switched = 0;
    initTheme(() => switched++);
    return () => switched;
  };

  it('switches the look in place, without reloading, and remembers it', () => {
    const switched = setup();
    const before = location.href;
    document.querySelector<HTMLButtonElement>('[data-look="kekfesto"]')!.click();
    expect(getPalette().id).toBe('kekfesto');
    expect(document.documentElement.dataset.theme).toBe('kekfesto');
    expect(pressed()).toEqual(['false', 'true']);
    expect(switched()).toBe(1);
    expect(localStorage.getItem('theme')).toBe('kekfesto');
    expect(location.href).toBe(before);
  });

  it('gives the legend the village dot colours of the current palette', () => {
    setup();
    const css = () => document.documentElement.style;
    expect(css().getPropertyValue('--village-dot')).toBe(getPalette().village);
    document.querySelector<HTMLButtonElement>('[data-look="kekfesto"]')!.click();
    expect(css().getPropertyValue('--village-dot')).toBe(getPalette().village);
    expect(css().getPropertyValue('--village-stroke')).toBe(getPalette().villageStroke);
  });

  it('does nothing when the current look is chosen again', () => {
    const switched = setup();
    document.querySelector<HTMLButtonElement>('[data-look="archive"]')!.click();
    expect(switched()).toBe(0);
  });

  it('keeps a ?theme= link in step with the chosen look', () => {
    history.replaceState(null, '', '/?theme=archive&lang=hu');
    setup();
    document.querySelector<HTMLButtonElement>('[data-look="kekfesto"]')!.click();
    expect(location.search).toBe('?theme=kekfesto&lang=hu');
  });
});

describe('restyleMap', () => {
  it('drops the old pattern tiles, keeps the loaded data and re-applies the app state', () => {
    const calls: string[] = [];
    let transform: ((prev: StyleSpecification | undefined, next: StyleSpecification) => StyleSpecification) | null =
      null;
    let onStyle: (() => void) | null = null;
    const map = {
      listImages: () => ['rg-1', 'marker', 'rg-2'],
      removeImage: (id: string) => calls.push(`remove ${id}`),
      setStyle: (_style: StyleSpecification, opts: { transformStyle: typeof transform }) => {
        calls.push('setStyle');
        transform = opts.transformStyle;
      },
      once: (event: string, fn: () => void) => {
        calls.push(`once ${event}`);
        onStyle = fn;
      },
    } as unknown as MapLibreMap;
    let reapplied = 0;
    const next = {
      version: 8,
      sources: { villages: { type: 'geojson', data: 'empty' } },
      layers: [],
    } as StyleSpecification;
    restyleMap(map, next, () => reapplied++);
    expect(calls).toEqual(['remove rg-1', 'remove rg-2', 'setStyle', 'once style.load']);
    const prev = {
      version: 8,
      sources: { villages: { type: 'geojson', data: 'loaded' } },
      layers: [],
    } as StyleSpecification;
    expect(transform!(prev, next).sources).toBe(prev.sources);
    expect(transform!(undefined, next).sources).toBe(next.sources);
    onStyle!();
    expect(reapplied).toBe(1);
  });
});
