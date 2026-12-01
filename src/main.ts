import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { MAP_BOUNDS } from './config';
import { boundsOf, dialectCounts, filterVillages, toGeoJSON } from './lib/filter';
import { displayDialect, esc, renderVillagePanel, youtubeEmbedUrl } from './lib/panel';
import { buildStyle } from './lib/style';
import type { Village } from './types';

const DATA = `${import.meta.env.BASE_URL}data/`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const map = new maplibregl.Map({
  container: 'map',
  style: buildStyle(DATA),
  bounds: MAP_BOUNDS,
  maxBounds: MAP_BOUNDS,
  minZoom: 4.5,
  maxZoom: 13,
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: false,
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Néptánc Tudástár · Natural Earth · GeoNames' }), 'bottom-left');

let villages: Village[] = [];
let shown: Village[] = [];
const selected = new Set<string>();
let activeId: number | null = null;

/* ---------- cities (HTML labels: no glyph server needed) ---------- */
async function addCities() {
  const fc = await (await fetch(`${DATA}cities.geojson`)).json();
  for (const f of fc.features) {
    const { name, local, pop } = f.properties;
    const el = document.createElement('div');
    el.className = `city ${pop >= 500_000 ? 'city-major' : ''}`;
    el.innerHTML = `<span class="city-dot"></span><span class="city-name">${esc(name)}</span>`;
    if (local && local !== name) el.title = local;
    new maplibregl.Marker({ element: el, anchor: 'left', offset: [-3, 0] }).setLngLat(f.geometry.coordinates).addTo(map);
  }
  const syncCityVisibility = () => document.body.classList.toggle('zoomed-out', map.getZoom() < 6.2);
  map.on('zoom', syncCityVisibility);
  syncCityVisibility();
}

/* ---------- filters ---------- */
function renderFilters() {
  const list = $('dialects');
  list.innerHTML = dialectCounts(villages).map(({ name, count }) => `
    <li><label class="dialect ${selected.has(name) ? 'on' : ''}">
      <input type="checkbox" value="${esc(name)}" ${selected.has(name) ? 'checked' : ''}>
      <span class="dialect-name">${esc(displayDialect(name))}</span><span class="dialect-count">${count}</span>
    </label></li>`).join('');
  $('clear-filter').hidden = selected.size === 0;
}

function applyFilter() {
  shown = filterVillages(villages, selected);
  (map.getSource('villages') as GeoJSONSource | undefined)?.setData(toGeoJSON(shown));
  activeId = null;
  const dances = shown.reduce((n, v) => n + v.dances.length, 0);
  $('stats').textContent = `${shown.length} villages · ${dances.toLocaleString('en')} dance films`;
  renderFilters();
}

/** After the user changes the filter, frame the matching villages (or the whole map when cleared). */
function frameVillages() {
  const b = selected.size ? boundsOf(shown) : MAP_BOUNDS;
  if (!b) return;
  const wide = innerWidth > 640;
  map.fitBounds(b, {
    padding: { top: 60, bottom: 60, left: wide ? 340 : 40, right: wide ? 60 : 40 },
    maxZoom: 9,
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900,
  });
}

$('dialects').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  if (input.checked) selected.add(input.value);
  else selected.delete(input.value);
  applyFilter();
  closePanel();
  frameVillages();
});
$('clear-filter').addEventListener('click', () => { selected.clear(); applyFilter(); closePanel(); frameVillages(); });

const sidebarToggle = $('sidebar-toggle');
sidebarToggle.addEventListener('click', () => {
  const open = sidebarToggle.getAttribute('aria-expanded') !== 'true';
  sidebarToggle.setAttribute('aria-expanded', String(open));
  $('sidebar').classList.toggle('collapsed', !open);
});
if (matchMedia('(max-width: 640px)').matches) sidebarToggle.click();

/* ---------- village panel ---------- */
function setActive(id: number | null) {
  if (activeId !== null) map.setFeatureState({ source: 'villages', id: activeId }, { active: false });
  activeId = id;
  if (id !== null) map.setFeatureState({ source: 'villages', id }, { active: true });
}

function openVillage(index: number) {
  const v = shown[index];
  if (!v) return;
  setActive(index);
  $('panel-body').innerHTML = renderVillagePanel(v);
  $('panel').hidden = false;
  $('panel-body').scrollTop = 0;
}

function closePanel() {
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
  $('player-caption').textContent = [li?.querySelector('h3')?.textContent, $('panel-body').querySelector('h2')?.textContent]
    .filter(Boolean).join(' — ');
  player.hidden = false;
  $('player-close').focus();
});

function closePlayer() {
  player.hidden = true;
  iframe.src = 'about:blank';
  lastFocus?.focus();
}
$('player-close').addEventListener('click', closePlayer);
player.addEventListener('click', (e) => { if (e.target === player) closePlayer(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!player.hidden) closePlayer();
  else if (!$('panel').hidden) closePanel();
});

/* ---------- map interaction ---------- */
const tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'village-tip', offset: 10 });

map.on('mousemove', 'villages', (e) => {
  const f = e.features?.[0] as MapGeoJSONFeature | undefined;
  if (!f) return;
  map.getCanvas().style.cursor = 'pointer';
  const v = shown[f.id as number];
  const n = f.properties.dances as number;
  tooltip.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
    .setHTML(`<strong>${esc(v.hu)}</strong>${v.local !== v.hu ? `<span>${esc(v.local)}</span>` : ''}<em>${n} ${n === 1 ? 'dance' : 'dances'}</em>`)
    .addTo(map);
});
map.on('mouseleave', 'villages', () => { map.getCanvas().style.cursor = ''; tooltip.remove(); });
map.on('click', 'villages', (e) => {
  const f = e.features?.[0];
  if (f) openVillage(f.id as number);
});
map.on('click', (e) => {
  if (!map.queryRenderedFeatures(e.point, { layers: ['villages'] }).length) closePanel();
});

map.on('load', async () => {
  villages = await (await fetch(`${DATA}villages.json`)).json();
  applyFilter();
  await addCities();
});
