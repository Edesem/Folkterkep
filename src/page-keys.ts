/**
 * The page's keys: Escape closes the film, else the village panel; N opens the next village in view
 * and P the previous one, so the map's dots can be reached without a mouse.
 */
import type { Map as MapLibreMap } from 'maplibre-gl';
import { t } from './lib/i18n';
import type { Padding } from './lib/layout';
import { stepVillageInView } from './lib/village-nav';

export interface PageKeysOptions {
  /** The map: its canvas's accessible name tells screen-reader users about the keys. */
  map: Pick<MapLibreMap, 'getCanvas' | 'unproject'>;
  /** Screen space the sidebar and the village panel cover: villages under them are not in view. */
  cover: () => Padding;
  villages: () => readonly { id: string; lon: number; lat: number }[];
  /** The open village's id. */
  current: () => string | null;
  /** Open a village, with focus on its name. */
  open: (id: string) => void;
  escape: () => void;
}

/** A field where N and P are typed, not commands (a checkbox is not one). */
const TYPING = 'input:not([type=checkbox],[type=radio],[type=button]), textarea, select, [contenteditable]';

/** Listen for the keys anywhere on the page but in a text field (the language switch translates the label). */
export function wirePageKeys(o: PageKeysOptions, signal?: AbortSignal): void {
  const canvas = o.map.getCanvas();
  canvas.dataset.i18nAriaLabel = 'mapKeys';
  canvas.setAttribute('aria-label', t('mapKeys'));
  const step = (dir: 1 | -1) => {
    const { top, bottom, left, right } = o.cover();
    const sw = o.map.unproject([left, canvas.clientHeight - bottom]).toArray();
    const ne = o.map.unproject([canvas.clientWidth - right, top]).toArray();
    const id = stepVillageInView(o.villages(), [sw, ne], o.current(), dir);
    if (id) o.open(id);
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.matches(TYPING))) return;
      const key = e.key.toLowerCase();
      if (key === 'escape') o.escape();
      // A dialog (the film player) keeps its keys: the page behind it is inert.
      else if ((key === 'n' || key === 'p') && !(e.target instanceof Element && e.target.closest('[role=dialog]'))) {
        e.preventDefault();
        step(key === 'n' ? 1 : -1);
      }
    },
    { signal },
  );
}
