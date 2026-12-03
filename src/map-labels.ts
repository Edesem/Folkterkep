/**
 * HTML labels on the map: dialect names, cities, rivers and villages. HTML rather than map symbol
 * layers, so no glyph server is needed. Labels are placed through `place` (main.ts makes a MapLibre
 * marker), and `declutter` hides any label that would overlap a more important one.
 */
import { declutter, type LabelBox } from './lib/declutter';
import { esc } from './lib/panel';
import { LANGS } from './lib/i18n';
import type { CityProps, FeatureCollection, PointGeometry, RiverLabelProps, Village } from './types';

export type Anchor = 'left' | 'bottom' | 'center';
export type PlaceLabel = (el: HTMLElement, at: [number, number], anchor: Anchor, offset: [number, number]) => void;

export interface MapLabels {
  /** Put a label on the map; a higher priority wins when labels overlap. */
  add(el: HTMLElement, priority: number, at: [number, number], anchor: Anchor, offset?: [number, number]): void;
  /** Hide labels that would overlap a more important one at the current view. */
  declutter(): void;
}

/** `obstacles`: elements no label may overlap, whatever its priority (the open village's tag). */
export function createMapLabels(place: PlaceLabel, obstacles: () => HTMLElement[] = () => []): MapLabels {
  const labels: { el: HTMLElement; priority: number }[] = [];
  return {
    add(el, priority, at, anchor, offset = [0, 0]) {
      labels.push({ el, priority });
      place(el, at, anchor, offset);
    },
    declutter() {
      const boxes: LabelBox[] = [];
      labels.forEach(({ el, priority }, i) => {
        el.classList.remove('crowded');
        if (el.hidden || getComputedStyle(el).display === 'none') return;
        const r = el.getBoundingClientRect();
        boxes.push({ id: String(i), x: r.left, y: r.top, w: r.width, h: r.height, priority });
      });
      obstacles().forEach((el, i) => {
        const r = el.getBoundingClientRect();
        boxes.push({ id: `obstacle-${i}`, x: r.left, y: r.top, w: r.width, h: r.height, priority: Infinity });
      });
      const keep = declutter(boxes, 4);
      for (const b of boxes) if (!keep.has(b.id)) labels[Number(b.id)]?.el.classList.add('crowded');
    },
  };
}

/** Label priority of a city of 500,000 or more: above every other label but the main dialect names. */
export const MAJOR_CITY_PRIORITY = 5000;

/**
 * Cities in Hungarian (outside the kingdom, in the page language), with the present-day name below. Big cities beat everything but dialect names;
 * other towns rank by population (in thousands).
 */
export function addCityLabels(labels: MapLabels, fc: FeatureCollection<CityProps, PointGeometry>): void {
  for (const f of fc.features) {
    const { name, local, en, ro, es, pop } = f.properties;
    const el = document.createElement('div');
    el.className = `city ${pop >= 500_000 ? 'city-major' : ''}`;
    // The name, and below it the present-day one when it differs (Kolozsvár, Cluj-Napoca).
    const names = (shown: string, lang?: string) =>
      `<span class="city-names"${lang ? ` data-lang="${lang}"` : ''}><span class="city-name">${esc(shown)}</span>${
        local && local !== shown ? `<span class="city-local">${esc(local)}</span>` : ''
      }</span>`;
    // A city outside the kingdom has a name per language: style.css shows the block for the page language.
    const byLang = en && { hu: name, en, ro: ro ?? en, es: es ?? en };
    el.innerHTML = `<span class="city-dot"></span>${
      byLang ? LANGS.map((lang) => names(byLang[lang], lang)).join('') : names(name)
    }`;
    labels.add(el, pop >= 500_000 ? MAJOR_CITY_PRIORITY : pop / 1000, f.geometry.coordinates, 'left', [-3, 0]);
  }
}

/** Below the dialect names and the big cities; the Danube and the Tisza above smaller towns. */
export function addRiverLabels(labels: MapLabels, fc: FeatureCollection<RiverLabelProps, PointGeometry>): void {
  for (const f of fc.features) {
    const { name, major } = f.properties;
    const el = document.createElement('div');
    el.className = `river-label ${major ? 'river-major' : ''}`;
    el.textContent = name;
    labels.add(el, major ? 800 : 120, f.geometry.coordinates, 'center');
  }
}

/** Village names show from this zoom level in (style.css hides them further out). */
const VILLAGE_LABEL_MIN_ZOOM = 8;

/**
 * Villages rank above towns of up to 250,000 people and minor rivers, below the major rivers and big
 * cities; among themselves, the village with more films wins.
 */
export const villageLabelPriority = (v: Village): number => 250 + v.dances.length;

/**
 * A name label beside each village dot. Returns a function that shows the labels of the villages
 * shown on the map and hides the rest.
 */
export function addVillageLabels(labels: MapLabels, villages: Village[]): (shown: Village[]) => void {
  const byId = new Map<string, HTMLElement>();
  for (const v of villages) {
    const el = document.createElement('div');
    el.className = 'village-label';
    el.textContent = v.hu;
    byId.set(v.id, el);
    labels.add(el, villageLabelPriority(v), [v.lon, v.lat], 'left', [10, 0]);
  }
  return (shown) => {
    const ids = new Set(shown.map((v) => v.id));
    for (const [id, el] of byId) el.hidden = !ids.has(id);
  };
}

/** Small towns and minor rivers show from this zoom level in (style.css: `body.zoomed-out`). */
const TOWN_LABEL_MIN_ZOOM = 6.2;

/**
 * Mark `<body>` for the labels shown at this zoom. When village names appear or go, declutter at
 * once: a label hidden by `display: none` was skipped by the last declutter, so it would otherwise
 * show unchecked until the zoom gesture ends.
 */
export function syncZoom(zoom: number, body: DOMTokenList, labels: MapLabels): void {
  body.toggle('zoomed-out', zoom < TOWN_LABEL_MIN_ZOOM);
  const far = zoom < VILLAGE_LABEL_MIN_ZOOM;
  if (body.contains('villages-far') === far) return;
  body.toggle('villages-far', far);
  labels.declutter();
}
