/**
 * The dialect regions on the map, their labels and their colours. There are two sets, both built
 * by the data pipeline (scripts/build-regions.ts): one from all films, and one from the sound films
 * only, whose borders fit the villages the "With sound only" filter leaves on the map. main.ts
 * passes in the map labels and the `dialects` map source, and picks the set with `use`.
 */
import { DIALECT_GROUPS } from './lib/dialects';
import { displayDialect, displayGroup } from './lib/i18n';
import { esc } from './lib/panel';
import { splitFirstWord } from './lib/text';
import { dialectColors } from './lib/style';
import { MAJOR_CITY_PRIORITY, type MapLabels } from './map-labels';
import type { FeatureCollection, RegionProps } from './types';

export type RegionData = FeatureCollection<RegionProps, GeoJSON.MultiPolygon>;

export interface DialectRegionsOptions {
  labels: MapLabels;
  /** Put region data in the map's `dialects` source. */
  setData: (data: RegionData) => void;
}

export interface DialectRegions {
  /** Add the region sets; without sound regions (they failed to load), all regions stand in. */
  load(all: RegionData, sound: RegionData | null): void;
  /** Draw the sound-film regions (`true`) or those of all films. */
  use(sound: boolean): void;
  /** Palette slot of a region in the set drawn now (undefined before the data is loaded). */
  color(id: string): number | undefined;
  /** Show the labels of the `visible` regions of the set drawn now (none when `on` is false), in the current language. */
  sync(visible: ReadonlySet<string>, on: boolean): void;
}

interface RegionSet {
  data: RegionData;
  colors: Map<string, number>;
  labels: Map<string, HTMLElement>;
}

export function createDialectRegions(o: DialectRegionsOptions): DialectRegions {
  let all: RegionSet | null = null;
  let sound: RegionSet | null = null;
  let current: RegionSet | null = null;

  const addSet = (data: RegionData): RegionSet => {
    const set: RegionSet = { data, colors: new Map(), labels: new Map() };
    for (const f of data.features) {
      const { dialect, color, label, group, villages } = f.properties;
      set.colors.set(dialect, color);
      const el = document.createElement('div');
      el.className = 'region-label';
      el.innerHTML = `<span class="swatch"></span><span class="region-name"></span>`;
      el.hidden = true;
      set.labels.set(dialect, el);
      // Main dialect names win over sub-region names, which win over cities.
      // Main dialect names beat every other label, the big cities included; sub-region names come below cities.
      o.labels.add(el, (group ? 1000 : MAJOR_CITY_PRIORITY + 1000) + villages, label, 'bottom', [0, -10]);
    }
    return set;
  };

  return {
    load(allData, soundData) {
      all = addSet(allData);
      sound = soundData ? addSet(soundData) : all;
    },
    use(withSound) {
      const next = withSound ? sound : all;
      if (!next || next === current) return;
      current = next;
      o.setData(next.data);
    },
    color: (id) => current?.colors.get(id),
    sync(visible, on) {
      for (const set of new Set([all, sound])) {
        if (!set) continue;
        for (const [d, el] of set.labels) {
          el.hidden = set !== current || !on || !visible.has(d);
          if (el.hidden) continue;
          const group = DIALECT_GROUPS.find((g) => g.id === d);
          const name = el.querySelector('.region-name')!;
          if (group) {
            // A main dialect's first word ("Erdélyi") is its short name: a phone shows only that (style.css).
            const [head, rest] = splitFirstWord(displayGroup(group));
            name.innerHTML = `${esc(head)}<span class="region-name-rest">${esc(rest)}</span>`;
          } else name.textContent = displayDialect(d);
          el.querySelector<HTMLElement>('.swatch')!.style.setProperty('--swatch', dialectColors()[set.colors.get(d)!]);
        }
      }
    },
  };
}
