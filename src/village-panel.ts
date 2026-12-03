/**
 * The village panel: opening a village lists its films, marks its dot and puts its label on the map;
 * closing undoes that. main.ts passes in the map, the popups and the villages the filter shows.
 */
import type { Map as MapLibreMap, Popup } from 'maplibre-gl';
import { firstStillListed } from './lib/dialect-filter';
import { renderVillagePanel, renderVillageTip } from './lib/panel';
import { motionMs } from './screen';
import type { Village } from './types';

export interface VillagePanelOptions {
  /** #panel, the film list inside it (#panel-body) and its close button. */
  root: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  /** The map whose `villages` source holds the dots: the open one is marked `active`. */
  map: MapLibreMap;
  /** The open village's label on the map, and the hover label it replaces. */
  tip: Pick<Popup, 'setLngLat' | 'setHTML' | 'addTo' | 'remove'>;
  hoverTip: Pick<Popup, 'remove'>;
  /** The villages the filter shows: only these can be opened. */
  villages: () => readonly Village[];
  /** After a village opens or closes (main.ts updates the address bar). */
  onChange: () => void;
  /** The other map labels: they give way to the open village's tag (src/map-labels.ts). */
  labels: { declutter(): void };
}

export interface VillagePanel {
  /** Id of the open village, or null. */
  readonly openId: string | null;
  /** The open village, if the filter still shows it. */
  current(): Village | undefined;
  /** Open a shown village; `focus` moves keyboard focus to its name (after a search pick or a click on its dot). */
  open(id: string, focus?: boolean): void;
  close(): void;
  /** Render the open village again (after a language switch), keeping the scroll position. */
  rerender(): void;
  /** Mark the open village's dot again (a new map style drops the mark). */
  remark(): void;
  /** Where the reader is, read while the panel is open: the film at the top of the list and those after it. */
  place(): string[];
  /** Open a village again after a filter change, at the first film of `place` that is still listed. */
  reopen(id: string, place: string[]): void;
}

export function createVillagePanel(o: VillagePanelOptions): VillagePanel {
  let openId: string | null = null;
  /** Village id of the marked dot. */
  let activeId: string | null = null;
  const mark = (id: string | null) => {
    if (activeId !== null) o.map.setFeatureState({ source: 'villages', id: activeId }, { active: false });
    activeId = id;
    if (id !== null) o.map.setFeatureState({ source: 'villages', id }, { active: true });
  };
  const find = (id: string | null) => (id === null ? undefined : o.villages().find((v) => v.id === id));
  const headHeight = () => o.body.querySelector<HTMLElement>('.panel-head')?.offsetHeight ?? 0;
  /** The film id a list item shows (its archive record link). */
  const filmIdOf = (li: Element) => li.querySelector('.source')?.textContent ?? '';
  const films = () => [...o.body.querySelectorAll<HTMLElement>('li.dance')];

  // The slide-in runs only on a real arrival (see style.css); a class rather than :not([hidden]), so a
  // reopen after a filter change or a rotation that swaps its keyframes cannot replay it. The labels
  // were measured against the panel's starting position, so measure them again where it lands.
  // A rotation that swaps the keyframes cancels the run: settle then too, rather than restart it.
  const settle = (e: Event) => {
    if (e.target !== o.root || !o.root.classList.contains('arriving')) return;
    o.root.classList.remove('arriving');
    o.labels.declutter();
  };
  o.root.addEventListener('animationend', settle);
  o.root.addEventListener('animationcancel', settle);
  /** True from closing an open panel until the next microtask: an open() in the same synchronous run (a filter change) swaps in place. */
  let closing = false;
  const show = (id: string, focus: boolean, arrive: boolean) => {
    const v = find(id);
    if (!v) return;
    if (arrive && o.root.hidden && !closing) o.root.classList.add('arriving');
    openId = id;
    mark(v.id);
    o.body.innerHTML = renderVillagePanel(v);
    o.root.hidden = false;
    o.body.scrollTop = 0;
    o.hoverTip.remove();
    o.tip.setLngLat([v.lon, v.lat]).setHTML(renderVillageTip(v)).addTo(o.map);
    if (focus) o.body.querySelector<HTMLElement>('h2')?.focus();
    o.labels.declutter();
    o.onChange();
  };

  const panel: VillagePanel = {
    get openId() {
      return openId;
    },
    current: () => find(openId),
    open: (id, focus = false) => show(id, focus, true),
    close() {
      if (!o.root.hidden) {
        closing = true;
        queueMicrotask(() => (closing = false));
      }
      openId = null;
      o.tip.remove();
      o.root.hidden = true;
      o.root.classList.remove('arriving');
      mark(null);
      o.labels.declutter();
      o.onChange();
    },
    rerender() {
      const v = find(openId);
      if (!v) return;
      const top = o.body.scrollTop;
      o.body.innerHTML = renderVillagePanel(v);
      o.body.scrollTop = top;
      o.tip.setHTML(renderVillageTip(v));
    },
    remark: () => mark(activeId),
    place() {
      if (openId === null) return [];
      const top = o.body.getBoundingClientRect().top + headHeight();
      const list = films();
      const at = list.findIndex((li) => li.getBoundingClientRect().bottom > top);
      return at < 0 ? [] : list.slice(at).map(filmIdOf);
    },
    reopen(id, place) {
      show(id, false, false);
      const list = films();
      const landOn = firstStillListed(place, list.map(filmIdOf));
      const li = list.find((x) => filmIdOf(x) === landOn);
      if (li) o.body.scrollTop = li.offsetTop - headHeight();
    },
  };
  o.closeButton.addEventListener('click', () => panel.close());
  // The dance index at the top of a long list: open the group and bring it to the top of the panel.
  o.body.addEventListener('click', (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('.dance-chip');
    const group = chip && o.body.querySelector<HTMLDetailsElement>(`details[data-group-index="${chip.dataset.jump}"]`);
    if (!group) return;
    group.open = true;
    // Its heading lands just under the village header, which stays at the top of the list.
    const top =
      o.body.scrollTop + group.getBoundingClientRect().top - o.body.getBoundingClientRect().top - headHeight();
    o.body.scrollTo({ top, behavior: motionMs(1) ? 'smooth' : 'auto' });
  });
  return panel;
}
