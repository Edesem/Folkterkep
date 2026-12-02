import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { MAP_BOUNDS } from './config';
import { declutter, type LabelBox } from './lib/declutter';
import { DIALECT_GROUPS, ISOLATES, toSubregions } from './lib/dialects';
import { boundsOf, countMatching, dialectCounts, filterVillages, toGeoJSON, withAudioOnly } from './lib/filter';
import { detectLang, displayGroup, getLang, isLang, setLang, t, tn, type Lang } from './lib/i18n';
import { displayDialect, esc, renderVillagePanel, youtubeEmbedUrl } from './lib/panel';
import { renderSearchResults, searchVillages } from './lib/search';
import { buildStyle, DIALECT_COLORS, groupColor, REGION_LAYERS, regionsKey } from './lib/style';
import { fitBoundsToViewport } from './lib/viewport';
import { loadJson } from './load';
import type { CityProps, FeatureCollection, PointGeometry, RegionProps, RiverLabelProps, Village } from './types';

const DATA = `${import.meta.env.BASE_URL}data/`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/* ---------- language ---------- */
const LANG_KEY = 'lang';
const storage = {
  get(): string | null {
    try {
      return localStorage.getItem(LANG_KEY);
    } catch {
      return null;
    }
  },
  set(v: string) {
    try {
      localStorage.setItem(LANG_KEY, v);
    } catch {
      /* private mode: keep for this visit only */
    }
  },
};
const urlLang = new URLSearchParams(location.search).get('lang');
setLang(detectLang(isLang(urlLang) ? urlLang : storage.get(), navigator.languages ?? [navigator.language]));

/** Translate the static page text marked with data-i18n* attributes. */
function translatePage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  type Key = Parameters<typeof t>[0];
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  // Trusted markup from our own string table (credit links).
  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml as Key);
  });
  for (const attr of ['aria-label', 'title', 'placeholder'] as const) {
    const data = ({ 'aria-label': 'i18nAriaLabel', title: 'i18nTitle', placeholder: 'i18nPlaceholder' } as const)[attr];
    document
      .querySelectorAll<HTMLElement>(`[data-i18n-${attr}]`)
      .forEach((el) => el.setAttribute(attr, t(el.dataset[data] as Key)));
  }
  document
    .querySelectorAll<HTMLButtonElement>('.lang-switch button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}
translatePage();

/** Extra room around the region when fully zoomed out (fraction of its size per side). */
const ZOOM_OUT_MARGIN = 0.08;
/** Screen space the floating sidebar covers: a left column on desktop, a top card (collapsed, with the search box) on phones. */
const PHONE = '(max-width: 640px)';
const coveredBySidebar = () => (matchMedia(PHONE).matches ? { top: 196 } : { left: 332 });
const panLimits = () => {
  const el = $('map');
  return fitBoundsToViewport(
    MAP_BOUNDS,
    el.clientWidth || innerWidth,
    el.clientHeight || innerHeight,
    ZOOM_OUT_MARGIN,
    coveredBySidebar(),
  );
};

const map = new maplibregl.Map({
  container: 'map',
  style: buildStyle(DATA),
  // Open fully zoomed out, so the whole kingdom is visible on any screen.
  bounds: panLimits(),
  maxBounds: panLimits(),
  minZoom: 3,
  maxZoom: 13,
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: false,
});
map.touchZoomRotate.disableRotation();
// Reshape the pan limits when the screen changes shape (resize, phone rotation).
map.on('resize', () => map.setMaxBounds(panLimits()));
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
map.addControl(
  new maplibregl.AttributionControl({
    compact: true,
    customAttribution: 'Néptánc Tudástár · HistoGIS (CC BY 4.0) · Natural Earth · GeoNames',
  }),
  'bottom-left',
);

let villages: Village[] = [];
/** Set once the data and dialect regions are in and the first filter has been applied. */
let dataReady = false;
let shown: Village[] = [];
const selected = new Set<string>();
/** Show only films with their original sound (and villages that have one). */
let audioOnly = false;
/** Villages left after the sound filter, before the dialect filter (recomputed in applyFilter). */
let pool: Village[] = [];
/** True once the map style has loaded, so its layers can be changed. */
let ready = false;
/**
 * Layer toggles. The checkboxes are the only record of their state: the browser may restore a
 * box's state on reload without firing `change`, so the map always reads them rather than a copy.
 */
const regionsOn = () => $<HTMLInputElement>('regions-toggle').checked;
const historicOn = () => $<HTMLInputElement>('historic-toggle').checked;
/** Village id of the highlighted dot. */
let activeId: string | null = null;
/** Dialect → palette slot, from the generated region data. */
const dialectColor = new Map<string, number>();
const regionLabels = new Map<string, HTMLElement>();
/** Every HTML map label with its placement priority (higher wins when labels overlap). */
const labels: { el: HTMLElement; priority: number }[] = [];

/** Hide labels that would overlap a more important one at the current view. */
function declutterLabels() {
  const boxes: LabelBox[] = [];
  labels.forEach(({ el, priority }, i) => {
    el.classList.remove('crowded');
    if (el.hidden || getComputedStyle(el).display === 'none') return;
    const r = el.getBoundingClientRect();
    boxes.push({ id: String(i), x: r.left, y: r.top, w: r.width, h: r.height, priority });
  });
  const keep = declutter(boxes, 4);
  for (const b of boxes) if (!keep.has(b.id)) labels[Number(b.id)].el.classList.add('crowded');
}

/* ---------- dialect regions ---------- */
async function addDialectRegions() {
  const fc = await loadJson<FeatureCollection<RegionProps>>(`${DATA}dialects.geojson`);
  for (const f of fc.features) {
    const { dialect, color, label } = f.properties;
    dialectColor.set(dialect, color);
    const el = document.createElement('div');
    el.className = 'region-label';
    el.innerHTML = `<span class="swatch" style="--swatch:${DIALECT_COLORS[color]}"></span><span class="region-name"></span>`;
    regionLabels.set(dialect, el);
    // Main dialect names win over sub-region names, which win over cities.
    labels.push({ el, priority: (f.properties.group ? 1000 : 2000) + f.properties.villages });
    new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -10] }).setLngLat(label).addTo(map);
  }
}

/** Main dialect whose sub-regions are drawn in place of its own region (hovered, or tapped on a touch screen). */
let openGroup: string | null = null;

/**
 * Regions to draw, by id. With a dialect filter: the ticked sub-regions. Otherwise the three main
 * dialects, except the open one, which shows its sub-regions. Only sub-regions with villages left
 * after the sound filter count, and a main dialect with none of them is left out.
 */
function visibleRegions(): Set<string> {
  const present = new Set(dialectCounts(pool).map((c) => c.name));
  if (selected.size) return new Set([...selected].filter((d) => present.has(d)));
  const out = new Set<string>();
  for (const g of DIALECT_GROUPS) {
    const subs = g.subs.filter((x) => present.has(x.id));
    if (!subs.length) continue;
    if (g.id === openGroup) for (const x of subs) out.add(x.id);
    else out.add(g.id);
  }
  return out;
}

function syncRegions() {
  const visible = visibleRegions();
  const filter = ['in', ['get', 'dialect'], ['literal', [...visible]]] as maplibregl.FilterSpecification;
  for (const id of REGION_LAYERS) {
    map.setFilter(id, filter);
    map.setLayoutProperty(id, 'visibility', regionsOn() ? 'visible' : 'none');
  }
  for (const [d, el] of regionLabels) {
    el.hidden = !regionsOn() || !visible.has(d);
    const group = DIALECT_GROUPS.find((g) => g.id === d);
    el.querySelector('.region-name')!.textContent = group ? displayGroup(group) : displayDialect(d);
  }
  declutterLabels();
}

/** Open the main dialect of the region under the pointer (null: none); only while no dialect filter is on. */
function setOpenGroup(f: MapGeoJSONFeature | undefined) {
  const id = f ? ((f.properties.group ?? f.properties.dialect) as string) : null;
  if (id === openGroup) return;
  openGroup = id;
  if (dataReady && !selected.size) syncRegions();
}

/* ---------- cities (HTML labels: no glyph server needed) ---------- */
async function addCities() {
  const fc = await loadJson<FeatureCollection<CityProps, PointGeometry>>(`${DATA}cities.geojson`);
  for (const f of fc.features) {
    const { name, local, pop } = f.properties;
    const el = document.createElement('div');
    el.className = `city ${pop >= 500_000 ? 'city-major' : ''}`;
    el.innerHTML = `<span class="city-dot"></span><span class="city-name">${esc(name)}</span>`;
    if (local && local !== name) el.title = local;
    labels.push({ el, priority: pop >= 500_000 ? 5000 : pop / 1000 });
    new maplibregl.Marker({ element: el, anchor: 'left', offset: [-3, 0] })
      .setLngLat(f.geometry.coordinates)
      .addTo(map);
  }
  const syncCityVisibility = () => document.body.classList.toggle('zoomed-out', map.getZoom() < 6.2);
  map.on('zoom', syncCityVisibility);
  syncCityVisibility();
}

/* ---------- rivers (HTML labels, like the cities) ---------- */
async function addRiverLabels() {
  const fc = await loadJson<FeatureCollection<RiverLabelProps, PointGeometry>>(`${DATA}river-labels.geojson`);
  for (const f of fc.features) {
    const { name, major } = f.properties;
    const el = document.createElement('div');
    el.className = `river-label ${major ? 'river-major' : ''}`;
    el.textContent = name;
    // Below the dialect names and the big cities; the Danube and the Tisza above smaller towns.
    labels.push({ el, priority: major ? 800 : 120 });
    new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(f.geometry.coordinates).addTo(map);
  }
}

/* ---------- filters ---------- */
/** Main dialects whose sub-regions are listed (all collapsed at first). */
const expanded = new Set<string>();

function filterRow(id: string, count: number, swatch: boolean, cls = '') {
  const on = selected.has(id);
  return `
    <li><label class="dialect ${cls} ${on ? 'on' : ''}">
      <input type="checkbox" value="${esc(id)}" ${on ? 'checked' : ''}>
      ${swatch ? `<span class="swatch" style="--swatch:${DIALECT_COLORS[dialectColor.get(id) ?? -1] ?? 'transparent'}"></span>` : ''}
      <span class="dialect-name">${esc(displayDialect(id))}</span><span class="dialect-count">${count}</span>
    </label></li>`;
}

/**
 * The three main dialects, each with a tick box for all its sub-regions and a button to list them,
 * then the isolates. Sub-regions without villages are left out, except a ticked one (shown at 0
 * so it can be unticked, e.g. when it has no sound films); so is a main dialect left with none.
 */
function renderFilters() {
  const list = $('dialects');
  const counts = new Map(dialectCounts(pool).map((c) => [c.name, c.count]));
  const listed = (id: string) => (counts.get(id) ?? 0) > 0 || selected.has(id);
  const rows = DIALECT_GROUPS.map((g, gi) => {
    const subs = g.subs.filter((x) => listed(x.id));
    if (!subs.length) return '';
    const ticked = subs.filter((x) => selected.has(x.id)).length;
    const all = ticked === subs.length;
    const open = expanded.has(g.id);
    const name = displayGroup(g);
    return `
    <li class="group">
      <div class="group-row">
        <button type="button" class="group-toggle" data-group="${g.id}" aria-expanded="${open}" aria-controls="subs-${g.id}"
          aria-label="${esc(t('expandGroup', { name }))}" title="${esc(t('expandGroup', { name }))}"></button>
        <label class="dialect group-label ${all ? 'on' : ''}">
          <input type="checkbox" data-group="${g.id}" ${all ? 'checked' : ''} ${ticked && !all ? 'data-mixed' : ''}>
          <span class="swatch" style="--swatch:${groupColor(gi)}"></span>
          <span class="dialect-name">${esc(name)}</span><span class="dialect-count">${countMatching(pool, new Set(subs.map((x) => x.id)))}</span>
        </label>
      </div>
      <ul class="subs" id="subs-${g.id}" ${open ? '' : 'hidden'}>${subs.map((x) => filterRow(x.id, counts.get(x.id) ?? 0, true)).join('')}</ul>
    </li>`;
  });
  const isolates = countMatching(pool, new Set([ISOLATES]));
  if (isolates || selected.has(ISOLATES)) rows.push(filterRow(ISOLATES, isolates, false, 'isolates'));
  list.innerHTML = rows.join('');
  // Partly ticked main dialects: only settable from script.
  list.querySelectorAll<HTMLInputElement>('input[data-mixed]').forEach((i) => {
    i.indeterminate = true;
  });
  $('clear-filter').hidden = selected.size === 0;
}

function renderStats() {
  const dances = shown.reduce((n, v) => n + v.dances.length, 0);
  $('stats').textContent = `${tn('villages', shown.length)} · ${tn('danceFilms', dances)}`;
}

function applyFilter() {
  // Close the open village first: the panel's index points into `shown`, so a stale one would
  // refer to whichever village takes that index after filtering. This also clears the highlight.
  closePanel();
  tooltip.remove();
  pool = audioOnly ? withAudioOnly(villages) : villages;
  shown = filterVillages(pool, selected);
  map.getSource<GeoJSONSource>('villages')?.setData(toGeoJSON(shown));
  renderStats();
  renderFilters();
  syncRegions();
}

/** When our own framing animation ends (not the user's drags or flicks). */
let framingUntil = 0;
const FRAME_MS = 900;
// A move the user starts (drag, wheel, pinch) ends ours.
map.on('movestart', (e) => {
  if (e.originalEvent) framingUntil = 0;
});

/**
 * Frame the shown villages: by default only while a dialect is ticked, else the whole map.
 * With nothing left to show (e.g. a ticked dialect has no sound films), zoom out to the whole map.
 */
function frameVillages(toShown = selected.size > 0) {
  const b = (toShown ? boundsOf(shown) : null) ?? panLimits();
  const wide = innerWidth > 640;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : FRAME_MS;
  framingUntil = performance.now() + duration;
  map.fitBounds(b, {
    padding: { top: 60, bottom: 60, left: wide ? 340 : 40, right: wide ? 60 : 40 },
    maxZoom: 9,
    duration,
  });
}

$('dialects').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  const group = DIALECT_GROUPS.find((g) => g.id === input.dataset.group);
  // A main dialect ticks or unticks all its listed sub-regions (a partly ticked one ticks them all).
  const ids = group
    ? group.subs.map((x) => x.id).filter((id) => !input.checked || pool.some((v) => v.dialects.includes(id)))
    : [input.value];
  for (const id of ids) {
    if (input.checked) selected.add(id);
    else selected.delete(id);
  }
  applyFilter();
  frameVillages();
});
$('dialects').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.group-toggle');
  if (!btn) return;
  const id = btn.dataset.group!;
  const open = !expanded.has(id);
  if (open) expanded.add(id);
  else expanded.delete(id);
  btn.setAttribute('aria-expanded', String(open));
  $(`subs-${id}`).hidden = !open;
});
function syncSoundSwitch() {
  const mode = audioOnly ? 'audio' : 'all';
  document
    .querySelectorAll<HTMLButtonElement>('#sound-switch button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sound === mode)));
}
$('sound-switch').addEventListener('click', (e) => {
  const mode = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-sound]')?.dataset.sound;
  if (!mode || (mode === 'audio') === audioOnly) return;
  audioOnly = mode === 'audio';
  syncSoundSwitch();
  // Before the map and data have loaded, just remember the choice: the load handler applies it.
  if (!dataReady) return;
  // The panel is about to be rebuilt: close a playing film, leaving focus on the switch.
  if (!player.hidden) {
    lastFocus = null;
    closePlayer();
  }
  const openId = openIndex !== null ? shown[openIndex].id : null;
  applyFilter();
  // Keep the open village if it is still shown, now listing only the films that match.
  const reopen = openId === null ? -1 : shown.findIndex((v) => v.id === openId);
  if (reopen >= 0) {
    // Come back to the film the user was looking at if it is still listed, else to the top.
    const body = $('panel-body');
    const top = body.getBoundingClientRect().top + body.querySelector<HTMLElement>('.panel-head')!.offsetHeight;
    const filmIdOf = (li: Element) => li.querySelector('.source')?.textContent ?? '';
    const before = [...body.querySelectorAll<HTMLElement>('li.dance')];
    const at = before.findIndex((li) => li.getBoundingClientRect().bottom > top);
    // That film and the ones after it, in order: the first still listed is where to land.
    const wanted = at < 0 ? [] : before.slice(at).map(filmIdOf);
    openVillage(reopen);
    const after = [...body.querySelectorAll<HTMLElement>('li.dance')];
    const again = wanted.map((id) => after.find((li) => filmIdOf(li) === id)).find(Boolean);
    if (again) body.scrollTop = again.offsetTop - body.querySelector<HTMLElement>('.panel-head')!.offsetHeight;
    return;
  }
  closePanel();
  // Reframe on the matching villages when none is left in the visible part of the map, or while our
  // own dialect zoom is still running, since the current view says nothing about where it ends.
  if (performance.now() < framingUntil || !shown.some(inOpenView)) frameVillages(selected.size > 0 || audioOnly);
});

/** Whether a village is on the map's screen area and not under the sidebar or village panel as they are now. */
function inOpenView(v: Village): boolean {
  const box = map.getContainer().getBoundingClientRect();
  const p = map.project([v.lon, v.lat]);
  const x = box.left + p.x;
  const y = box.top + p.y;
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
  return !['sidebar', 'panel'].some((id) => {
    const el = $(id);
    if (el.hidden) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
}
$('clear-filter').addEventListener('click', () => {
  selected.clear();
  applyFilter();
  frameVillages();
});

/* ---------- layer toggles ---------- */
const HISTORIC_LAYERS = ['historic-outside', 'historic-croatia', 'historic-casing', 'historic-border'];
function syncHistoric() {
  const on = historicOn();
  for (const id of HISTORIC_LAYERS) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  $('historic-sub').classList.toggle('off', !on);
}
// Before the map has loaded, the change is applied by the load handler instead.
$('historic-toggle').addEventListener('change', () => {
  $('historic-sub').classList.toggle('off', !historicOn()); // the legend can follow at once
  if (ready) syncHistoric();
});
// Paint the regions legend key from the dialect palette; unticking the toggle leaves villages only.
document.querySelector<HTMLElement>('.key-regions')?.style.setProperty('--regions-key', regionsKey());
// The browser may have restored the 1914 box unticked: match its legend row before the map loads.
$('historic-sub').classList.toggle('off', !historicOn());
$('regions-toggle').addEventListener('change', () => {
  if (ready) syncRegions();
});

const sidebarToggle = $('sidebar-toggle');
sidebarToggle.addEventListener('click', () => {
  const open = sidebarToggle.getAttribute('aria-expanded') !== 'true';
  sidebarToggle.setAttribute('aria-expanded', String(open));
  $('sidebar').classList.toggle('collapsed', !open);
});
if (matchMedia(PHONE).matches) sidebarToggle.click();

/* ---------- village panel ---------- */
function setActive(id: string | null) {
  if (activeId !== null) map.setFeatureState({ source: 'villages', id: activeId }, { active: false });
  activeId = id;
  if (id !== null) map.setFeatureState({ source: 'villages', id }, { active: true });
}

let openIndex: number | null = null;

function openVillage(index: number) {
  const v = shown[index];
  if (!v) return;
  openIndex = index;
  setActive(v.id);
  $('panel-body').innerHTML = renderVillagePanel(v);
  $('panel').hidden = false;
  $('panel-body').scrollTop = 0;
}

function closePanel() {
  openIndex = null;
  $('panel').hidden = true;
  setActive(null);
}
$('panel-close').addEventListener('click', closePanel);

/* ---------- in-page video player ---------- */
const player = $('player');
const iframe = $<HTMLIFrameElement>('player-iframe');
let lastFocus: HTMLElement | null = null;

$('panel-body').addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.video');
  if (!a?.dataset.youtube || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  lastFocus = a;
  iframe.src = youtubeEmbedUrl(a.dataset.youtube);
  const li = a.closest('li.dance');
  $('player-caption').textContent = [
    li?.querySelector('.dance-name')?.textContent,
    $('panel-body').querySelector('h2')?.textContent,
  ]
    .filter(Boolean)
    .join(' — ');
  player.hidden = false;
  $('player-close').focus();
});

function closePlayer() {
  player.hidden = true;
  iframe.src = 'about:blank';
  lastFocus?.focus();
}
$('player-close').addEventListener('click', closePlayer);
player.addEventListener('click', (e) => {
  if (e.target === player) closePlayer();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.target === searchInput) return;
  if (!player.hidden) closePlayer();
  else if (!$('panel').hidden) closePanel();
});

/* ---------- village search ---------- */
const searchInput = $<HTMLInputElement>('search');
const searchList = $('search-results');
let results: Village[] = [];
let activeResult = -1;

function setActiveResult(i: number) {
  activeResult = i;
  searchList.querySelectorAll('[role="option"]').forEach((el, j) => el.setAttribute('aria-selected', String(j === i)));
  const el = i >= 0 ? searchList.querySelector<HTMLElement>(`#search-result-${i}`) : null;
  el?.scrollIntoView({ block: 'nearest' });
  if (el) searchInput.setAttribute('aria-activedescendant', el.id);
  else searchInput.removeAttribute('aria-activedescendant');
}

function closeResults() {
  searchList.hidden = true;
  searchInput.setAttribute('aria-expanded', 'false');
  setActiveResult(-1);
}

function renderResults() {
  const q = searchInput.value;
  if (!q.trim()) {
    results = [];
    closeResults();
    return;
  }
  results = searchVillages(villages, q);
  searchList.innerHTML = renderSearchResults(results);
  searchList.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');
  setActiveResult(results.length ? 0 : -1);
}

/** Open a village found by search, first clearing any filter that hides it, and fly to it. */
function goToVillage(id: string) {
  if (!shown.some((v) => v.id === id)) {
    selected.clear();
    if (audioOnly && !withAudioOnly(villages).some((v) => v.id === id)) {
      audioOnly = false;
      syncSoundSwitch();
    }
    applyFilter();
  }
  const i = shown.findIndex((v) => v.id === id);
  if (i < 0) return;
  openVillage(i);
  const v = shown[i];
  const phone = matchMedia(PHONE).matches;
  map.flyTo({
    center: [v.lon, v.lat],
    zoom: Math.max(map.getZoom(), 9),
    // Keep the village clear of the sidebar and the panel it just opened.
    padding: phone
      ? { top: 200, bottom: innerHeight * 0.62, left: 0, right: 0 }
      : { top: 0, bottom: 0, left: 332, right: 396 },
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200,
  });
  searchInput.value = '';
  closeResults();
  searchInput.blur();
}

searchInput.addEventListener('input', renderResults);
searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim()) renderResults();
});
searchInput.addEventListener('blur', closeResults);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!searchList.hidden) closeResults();
    else {
      searchInput.value = '';
      searchInput.blur();
    }
    e.preventDefault();
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    // A closed list reopens on its first result rather than stepping past it.
    if (searchList.hidden) {
      renderResults();
      return;
    }
    if (!results.length) return;
    const step = e.key === 'ArrowDown' ? 1 : -1;
    setActiveResult((activeResult + step + results.length) % results.length);
  } else if (e.key === 'Enter' && !searchList.hidden && activeResult >= 0) {
    goToVillage(results[activeResult].id);
    e.preventDefault();
  }
});
// Keep focus in the box while clicking a result, so blur doesn't close the list first.
searchList.addEventListener('mousedown', (e) => e.preventDefault());
searchList.addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]')?.dataset.id;
  if (id) goToVillage(id);
});

/* ---------- map interaction ---------- */
const tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'village-tip', offset: 10 });

/**
 * Index in `shown` of a rendered village. Looked up by village id, not the feature id: just after a
 * filter change the map can still render the previous list, whose indices no longer match.
 */
function shownIndex(f: MapGeoJSONFeature | undefined): number | null {
  const i = f ? shown.findIndex((v) => v.id === f.properties.id) : -1;
  return i < 0 ? null : i;
}

map.on('mousemove', 'villages', (e) => {
  const f = e.features?.[0];
  const i = shownIndex(f);
  if (!f || i === null) {
    map.getCanvas().style.cursor = '';
    tooltip.remove();
    return;
  }
  map.getCanvas().style.cursor = 'pointer';
  const v = shown[i];
  const n = v.dances.length;
  tooltip
    .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
    .setHTML(
      `<strong>${esc(v.hu)}</strong>${v.local !== v.hu ? `<span>${esc(v.local)}</span>` : ''}<em>${esc(tn('dances', n))}</em>`,
    )
    .addTo(map);
});
map.on('mouseleave', 'villages', () => {
  map.getCanvas().style.cursor = '';
  tooltip.remove();
});
map.on('click', 'villages', (e) => {
  const i = shownIndex(e.features?.[0]);
  if (i !== null) openVillage(i);
});
map.on('mousemove', 'dialect-fill', (e) => setOpenGroup(e.features?.[0]));
map.on('mouseleave', 'dialect-fill', () => setOpenGroup(undefined));
map.on('click', (e) => {
  // Touch screens have no hover: a tap on a main dialect's region opens it, a tap off the regions closes it.
  if (regionsOn()) setOpenGroup(map.queryRenderedFeatures(e.point, { layers: ['dialect-fill'] })[0]);
});
map.on('click', (e) => {
  // Same lookup as the village handler, so a dot the filter just removed counts as empty map.
  if (shownIndex(map.queryRenderedFeatures(e.point, { layers: ['villages'] })[0]) === null) closePanel();
});

/* ---------- language switch ---------- */
document.querySelector('.lang-switch')!.addEventListener('click', (e) => {
  const lang = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-lang]')?.dataset.lang;
  if (!isLang(lang) || lang === getLang()) return;
  switchLang(lang);
});

function switchLang(lang: Lang) {
  setLang(lang);
  storage.set(lang);
  translatePage();
  if (!dataReady) return;
  // Re-render everything built from data; keep the filter, view and open village as they are.
  renderStats();
  renderFilters();
  syncRegions();
  if (openIndex !== null) {
    const top = $('panel-body').scrollTop;
    $('panel-body').innerHTML = renderVillagePanel(shown[openIndex]);
    $('panel-body').scrollTop = top;
  }
  tooltip.remove();
  if (!searchList.hidden) renderResults();
}

/** Tell the user the data is missing, instead of leaving an empty map and a disabled search box. */
function reportLoadError(err: unknown) {
  console.error('map data unavailable', err);
  const stats = $('stats');
  // Marked like the static page text, so the language switch translates it too.
  stats.dataset.i18n = 'loadError';
  stats.textContent = t('loadError');
  stats.classList.add('error');
}

map.on('load', () => {
  start().catch(reportLoadError);
});

async function start() {
  // Layer toggles only need the style; apply any change made while it loaded.
  ready = true;
  syncHistoric();
  syncRegions();
  villages = toSubregions(await loadJson<Village[]>(`${DATA}villages.json`));
  await addDialectRegions();
  applyFilter();
  dataReady = true;
  searchInput.disabled = false;
  // Optional layers: a missing file must not stop the label declutter below from being set up.
  await addCities().catch((err: unknown) => console.warn('city labels unavailable', err));
  await addRiverLabels().catch((err: unknown) => console.warn('river labels unavailable', err));
  declutterLabels();
  map.on('moveend', declutterLabels);
}
