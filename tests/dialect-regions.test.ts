// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDialectRegions, type RegionData } from '../src/dialect-regions';
import { setLang } from '../src/lib/i18n';
import { dialectColors } from '../src/lib/style';
import { MAJOR_CITY_PRIORITY, type MapLabels } from '../src/map-labels';

const region = (dialect: string, color: number, label: [number, number], group?: string) => ({
  type: 'Feature' as const,
  properties: { dialect, villages: 3, label, color, ...(group ? { group } : {}) },
  geometry: { type: 'MultiPolygon' as const, coordinates: [] },
});
const fc = (...features: ReturnType<typeof region>[]): RegionData => ({ type: 'FeatureCollection', features });

const all = fc(region('east', 9, [24, 46.5]), region('kalotaszeg', 8, [23, 46.8], 'east'));
const sound = fc(region('east', 9, [25, 46.4]), region('kalotaszeg', 10, [23.1, 46.9], 'east'));

describe('dialect regions', () => {
  let setData: ReturnType<typeof vi.fn<(d: RegionData) => void>>;
  let added: { el: HTMLElement; priority: number; at: [number, number] }[];
  let labels: MapLabels;

  beforeEach(() => {
    setLang('en');
    setData = vi.fn<(d: RegionData) => void>();
    added = [];
    labels = { add: (el, priority, at) => added.push({ el, priority, at }), declutter: vi.fn() };
  });

  const labelsAt = (at: [number, number]) => added.filter((l) => l.at[0] === at[0] && l.at[1] === at[1]);
  const shownNames = () => added.filter((l) => !l.el.hidden).map((l) => l.el.textContent);

  it('has no colours and draws nothing before the data is loaded', () => {
    const r = createDialectRegions({ labels, setData });
    r.use(true);
    r.sync(new Set(['east']), true);
    expect(r.color('east')).toBeUndefined();
    expect(setData).not.toHaveBeenCalled();
  });

  it('draws all regions, with their colours and labels, until the sound view is chosen', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, sound);
    r.use(false);
    expect(setData).toHaveBeenLastCalledWith(all);
    expect(r.color('kalotaszeg')).toBe(8);
    r.sync(new Set(['east']), true);
    expect(shownNames()).toEqual(['Transylvanian dialect']);
    expect(labelsAt([24, 46.5])[0].el.hidden).toBe(false);
  });

  it('switches to the sound regions, their colours and their labels in the sound view', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, sound);
    r.use(true);
    expect(setData).toHaveBeenLastCalledWith(sound);
    expect(r.color('kalotaszeg')).toBe(10);
    r.sync(new Set(['east', 'kalotaszeg']), true);
    expect(shownNames().sort()).toEqual(['Kalotaszeg', 'Transylvanian dialect']);
    expect(labelsAt([25, 46.4])[0].el.hidden).toBe(false);
    expect(labelsAt([24, 46.5])[0].el.hidden).toBe(true);
  });

  it('only sets the map data when the view changes', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, sound);
    r.use(true);
    r.use(true);
    expect(setData).toHaveBeenCalledTimes(1);
    r.use(false);
    expect(setData).toHaveBeenCalledTimes(2);
  });

  it('keeps all regions in the sound view when the sound regions could not be loaded', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, null);
    r.use(true);
    expect(setData).toHaveBeenLastCalledWith(all);
    expect(added).toHaveLength(2);
  });

  it('hides every label when the regions are switched off', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, sound);
    r.use(false);
    r.sync(new Set(['east', 'kalotaszeg']), false);
    expect(shownNames()).toEqual([]);
  });

  it('ranks main dialect names above sub-region names, and paints the swatch in the region colour', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, null);
    r.use(false);
    r.sync(new Set(['east']), true);
    const [main, sub] = labelsAt([24, 46.5]).concat(labelsAt([23, 46.8]));
    expect(main.priority).toBeGreaterThan(sub.priority);
    // Main dialect names beat even the big cities' labels; sub-region names give way to them.
    expect(main.priority).toBeGreaterThan(MAJOR_CITY_PRIORITY);
    expect(sub.priority).toBeLessThan(MAJOR_CITY_PRIORITY);
    expect(main.el.querySelector<HTMLElement>('.swatch')!.style.getPropertyValue('--swatch')).toBe(dialectColors()[9]);
  });

  it('names the labels in the current language', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, null);
    r.use(false);
    setLang('hu');
    r.sync(new Set(['east']), true);
    expect(shownNames()).toEqual(['Erdélyi táncdialektus']);
  });

  it('keeps a main dialect\'s first word apart, so a phone can show just "Erdélyi"', () => {
    const r = createDialectRegions({ labels, setData });
    r.load(all, null);
    r.use(false);
    setLang('hu');
    r.sync(new Set(['east', 'kalotaszeg']), true);
    const main = added.find((l) => !l.el.hidden && l.el.textContent === 'Erdélyi táncdialektus')!;
    expect(main.el.querySelector('.region-name-rest')!.textContent).toBe(' táncdialektus');
    const sub = added.find((l) => !l.el.hidden && l.el.textContent === 'Kalotaszeg')!;
    expect(sub.el.querySelector('.region-name-rest')).toBeNull();
  });
});
