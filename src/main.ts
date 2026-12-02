import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { MAP_BOUNDS } from './config';
import { firstStillListed, idsToToggle, renderDialectFilters, visibleRegions } from './lib/dialect-filter';
import { DIALECT_GROUPS, toSubregions } from './lib/dialects';
import { boundsOf, filterVillages, toGeoJSON, withAudioOnly } from './lib/filter';
import { displayGroup, t, tn } from './lib/i18n';
import { displayDialect, findDanceByFilm, renderRecordCard, renderVillagePanel, renderVillageTip } from './lib/panel';
import { renderSearchResults, searchVillages } from './lib/search';
import { buildStyle, dialectColors, HISTORIC_LAYERS, REGION_LAYERS, regionsKey } from './lib/style';
import { flyToPadding, framePadding, COMPACT_QUERY, sidebarInsets } from './lib/layout';
import { fitBoundsToViewport } from './lib/viewport';
import { loadJson } from './load';
import { addCityLabels, addRiverLabels, addVillageLabels, createMapLabels, syncZoom } from './map-labels';
import { selectedTip, tooltip } from './tips';
import { initTheme, registerPatterns, restyleMap } from './theme-ui';
import { initLang, wireLangSwitch } from './lang-ui';
import { createPlayer } from './player';
import { parseUrlState, writeUrlState } from './lib/url-state';
import type { CityProps, FeatureCollection, PointGeometry, RegionProps, RiverLabelProps, Village } from './types';

const DATA = `${import.meta.env.BASE_URL}data/`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/* ---------- language and look ---------- */
initLang();
initTheme(() => restyleMap(map, buildStyle(DATA), restyled));

/** Extra room around the region when fully zoomed out (fraction of its size per side). */
const ZOOM_OUT_MARGIN = 0.08;
const isCompact = () => matchMedia(COMPACT_QUERY).matches;
/** Animation length, or none when the user asks for reduced motion. */
const motionMs = (ms: number) => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);
const panLimits = () => {
  const el = $('map');
  return fitBoundsToViewport(
    MAP_BOUNDS,
    el.clientWidth || innerWidth,
    el.clientHeight || innerHeight,
    ZOOM_OUT_MARGIN,
    sidebarInsets(isCompact(), innerHeight, innerWidth),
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
registerPatterns(map);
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
/** Show only films with sound (and villages that have one). */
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
/** Every HTML map label; MapLibre markers place them. */
const labels = createMapLabels((el, at, anchor, offset) =>
  new maplibregl.Marker({ element: el, anchor, offset }).setLngLat(at).addTo(map),
);
const declutterLabels = () => labels.declutter();
/** Shows the name labels of the villages on the map (set once the villages are loaded). */
let showVillageLabels: (shown: Village[]) => void = () => {};

/* ---------- dialect regions ---------- */
async function addDialectRegions() {
  const fc = await loadJson<FeatureCollection<RegionProps, GeoJSON.MultiPolygon>>(`${DATA}dialects.geojson`);
  map.getSource<GeoJSONSource>('dialects')?.setData(fc);
  for (const f of fc.features) {
    const { dialect, color, label } = f.properties;
    dialectColor.set(dialect, color);
    const el = document.createElement('div');
    el.className = 'region-label';
    el.innerHTML = `<span class="swatch"></span><span class="region-name"></span>`;
    regionLabels.set(dialect, el);
    // Main dialect names win over sub-region names, which win over cities.
    labels.add(el, (f.properties.group ? 1000 : 2000) + f.properties.villages, label, 'bottom', [0, -10]);
  }
}

/** Main dialect whose sub-regions are drawn in place of its own region (hovered, or tapped on a touch screen). */
let openGroup: string | null = null;

function syncRegions() {
  const visible = visibleRegions(pool, selected, openGroup);
  const filter = ['in', ['get', 'dialect'], ['literal', [...visible]]] as maplibregl.FilterSpecification;
  for (const id of REGION_LAYERS) {
    map.setFilter(id, filter);
    map.setLayoutProperty(id, 'visibility', regionsOn() ? 'visible' : 'none');
  }
  for (const [d, el] of regionLabels) {
    el.hidden = !regionsOn() || !visible.has(d);
    const group = DIALECT_GROUPS.find((g) => g.id === d);
    el.querySelector('.region-name')!.textContent = group ? displayGroup(group) : displayDialect(d);
    el.querySelector<HTMLElement>('.swatch')!.style.setProperty('--swatch', swatchColor(d));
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

/* ---------- cities and rivers (src/map-labels.ts) ---------- */
async function addCities() {
  addCityLabels(labels, await loadJson<FeatureCollection<CityProps, PointGeometry>>(`${DATA}cities.geojson`));
}
async function addRivers() {
  addRiverLabels(
    labels,
    await loadJson<FeatureCollection<RiverLabelProps, PointGeometry>>(`${DATA}river-labels.geojson`),
  );
}

const syncZoomClasses = () => syncZoom(map.getZoom(), document.body.classList, labels);
map.on('zoom', syncZoomClasses);
syncZoomClasses();

/* ---------- filters ---------- */
/** Main dialects whose sub-regions are listed (all collapsed at first). */
const expanded = new Set<string>();

const swatchColor = (id: string) => dialectColors()[dialectColor.get(id) ?? -1] ?? 'transparent';

function renderFilters() {
  const list = $('dialects');
  list.innerHTML = renderDialectFilters({ pool, selected, expanded, swatchColor });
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
  // Close the open village first: the filter may hide it. This also clears the highlight.
  closePanel();
  tooltip.remove();
  pool = audioOnly ? withAudioOnly(villages) : villages;
  shown = filterVillages(pool, selected);
  map.getSource<GeoJSONSource>('villages')?.setData(toGeoJSON(shown));
  showVillageLabels(shown);
  renderStats();
  renderFilters();
  syncRegions();
  syncUrl();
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
  const duration = motionMs(FRAME_MS);
  framingUntil = performance.now() + duration;
  map.fitBounds(b, {
    padding: framePadding(isCompact(), innerHeight, innerWidth),
    maxZoom: 9,
    duration,
  });
}

$('dialects').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  // A main dialect ticks or unticks all its listed sub-regions (a partly ticked one ticks them all).
  for (const id of idsToToggle({ group: input.dataset.group, value: input.value }, input.checked, pool)) {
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
  player.close(false);
  const reopen = openId;
  applyFilter();
  // Keep the open village if it is still shown, now listing only the films that match.
  if (reopen !== null && shown.some((v) => v.id === reopen)) {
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
    const landOn = firstStillListed(wanted, after.map(filmIdOf));
    const again = after.find((li) => filmIdOf(li) === landOn);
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
if (isCompact()) sidebarToggle.click();

/* ---------- village panel ---------- */
function setActive(id: string | null) {
  if (activeId !== null) map.setFeatureState({ source: 'villages', id: activeId }, { active: false });
  activeId = id;
  if (id !== null) map.setFeatureState({ source: 'villages', id }, { active: true });
}

/** Id of the village whose panel is open. */
let openId: string | null = null;

/** The shown village with this id, if the filter has not hidden it. */
const shownVillage = (id: unknown): Village | undefined => shown.find((v) => v.id === id);

/** Open a village's panel; `focus` moves keyboard focus to its name (after a search pick or a click on its dot). */
function openVillage(id: string, focus = false) {
  const v = shownVillage(id);
  if (!v) return;
  openId = id;
  setActive(v.id);
  $('panel-body').innerHTML = renderVillagePanel(v);
  $('panel').hidden = false;
  $('panel-body').scrollTop = 0;
  tooltip.remove();
  selectedTip.setLngLat([v.lon, v.lat]).setHTML(renderVillageTip(v)).addTo(map);
  if (focus) $('panel-body').querySelector('h2')?.focus();
  syncUrl();
}

function closePanel() {
  openId = null;
  selectedTip.remove();
  $('panel').hidden = true;
  setActive(null);
  syncUrl();
}
$('panel-close').addEventListener('click', closePanel);

/* ---------- in-page video player (src/player.ts) ---------- */
const player = createPlayer(syncUrl);

$('panel-body').addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.video');
  if (!a?.dataset.youtube || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  playFilm(a.dataset.youtube, a);
});

/** Play a film of the open village, with its record card; focus goes back to its link in the panel on close. */
const filmLink = (youtube: string) => $('panel-body').querySelector<HTMLElement>(`a.video[data-youtube="${youtube}"]`);
function playFilm(youtube: string, from = filmLink(youtube)) {
  const v = openId === null ? undefined : shownVillage(openId);
  const d = v && findDanceByFilm(v, youtube);
  player.open(d?.youtube ?? decodeURIComponent(youtube), v && d ? renderRecordCard(v, d) : '', from);
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.target === searchInput) return;
  if (player.film !== null) player.close();
  else if (!$('panel').hidden) closePanel();
});

/** Keep the address bar in step with the view, so it can be shared and survives a reload. */
function syncUrl() {
  if (!dataReady) return;
  const state = { village: openId, dialects: [...selected], sound: audioOnly, film: player.film };
  const address = `${location.pathname}${writeUrlState(location.search, state)}${location.hash}`;
  history.replaceState(history.state, '', address);
}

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
  const v = shownVillage(id);
  if (!v) return;
  openVillage(id, true);
  map.flyTo({
    center: [v.lon, v.lat],
    zoom: Math.max(map.getZoom(), 9),
    // Keep the village clear of the sidebar and the panel it just opened.
    padding: flyToPadding(isCompact(), innerHeight, innerWidth),
    duration: motionMs(1200),
  });
  searchInput.value = '';
  closeResults();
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

/**
 * The shown village a rendered dot stands for. Just after a filter change the map can still render
 * the previous list, so a dot the filter has just hidden gives undefined.
 */
const villageOf = (f: MapGeoJSONFeature | undefined): Village | undefined =>
  f ? shownVillage(f.properties.id) : undefined;

map.on('mousemove', 'villages', (e) => {
  const f = e.features?.[0];
  const v = villageOf(f);
  if (!f || !v) {
    map.getCanvas().style.cursor = '';
    tooltip.remove();
    return;
  }
  map.getCanvas().style.cursor = 'pointer';
  // The open village already carries its own label.
  if (v.id === openId) {
    tooltip.remove();
    return;
  }
  tooltip
    .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
    .setHTML(renderVillageTip(v))
    .addTo(map);
});
map.on('mouseleave', 'villages', () => {
  map.getCanvas().style.cursor = '';
  tooltip.remove();
});
map.on('click', 'villages', (e) => {
  const v = villageOf(e.features?.[0]);
  if (v) openVillage(v.id, true);
});
map.on('mousemove', 'dialect-fill', (e) => setOpenGroup(e.features?.[0]));
map.on('mouseleave', 'dialect-fill', () => setOpenGroup(undefined));
map.on('click', (e) => {
  // Touch screens have no hover: a tap on a main dialect's region opens it, a tap off the regions closes it.
  if (regionsOn()) setOpenGroup(map.queryRenderedFeatures(e.point, { layers: ['dialect-fill'] })[0]);
});
map.on('click', (e) => {
  // Same lookup as the village handler, so a dot the filter just removed counts as empty map.
  if (!villageOf(map.queryRenderedFeatures(e.point, { layers: ['villages'] })[0])) closePanel();
});

/* ---------- language switch (src/lang-ui.ts) ---------- */
wireLangSwitch(() => {
  if (!dataReady) return;
  // Re-render everything built from data; keep the filter, view and open village as they are.
  renderStats();
  renderFilters();
  syncRegions();
  const open = openId === null ? undefined : shownVillage(openId);
  if (open) {
    const top = $('panel-body').scrollTop;
    $('panel-body').innerHTML = renderVillagePanel(open);
    $('panel-body').scrollTop = top;
    selectedTip.setHTML(renderVillageTip(open));
  }
  tooltip.remove();
  if (!searchList.hidden) renderResults();
});

/** After the look switch: re-apply to the new map style what the app set on the old one. */
function restyled() {
  syncHistoric();
  syncRegions();
  renderFilters();
  if (activeId !== null) map.setFeatureState({ source: 'villages', id: activeId }, { active: true });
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
  showVillageLabels = addVillageLabels(labels, villages);
  // Restore the view a shared or reloaded address names (src/lib/url-state.ts).
  const url = parseUrlState(location.search, new Set(villages.flatMap((v) => v.dialects)));
  url.dialects.forEach((d) => selected.add(d));
  // A choice made on the sound switch while the data loaded stands.
  if (url.sound) audioOnly = true;
  syncSoundSwitch();
  applyFilter();
  dataReady = true;
  searchInput.disabled = false;
  syncUrl();
  if (url.village && villages.some((v) => v.id === url.village)) {
    goToVillage(url.village);
    if (url.film && findDanceByFilm(shownVillage(url.village)!, url.film)) playFilm(url.film);
  }
  // Optional layers: a missing file must not stop the label declutter below from being set up.
  await addCities().catch((err: unknown) => console.warn('city labels unavailable', err));
  await addRivers().catch((err: unknown) => console.warn('river labels unavailable', err));
  declutterLabels();
  map.on('moveend', declutterLabels);
}
