/**
 * Builds the static base-map layers in public/data/:
 *   rivers.geojson   – the rivers that matter for dance geography (scripts/lib/rivers.ts), from OSM
 *                      (falls back to Natural Earth if Overpass is unreachable), named in Hungarian
 *   river-labels.geojson – where to label each of those rivers
 *   lakes.geojson    – lakes such as the Balaton, Fertő and Tisza-tó (Natural Earth lakes, global + Europe)
 *   borders.geojson  – present-day country borders (Natural Earth admin-0 boundary lines)
 *   cities.geojson   – major cities, labelled in Hungarian (Natural Earth populated places)
 *   historic.geojson – the Kingdom of Hungary before 1918, incl. Croatia-Slavonia (HistoGIS)
 *
 * `npm run data:geo -- rivers` rebuilds only the two river files.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_BOUNDS } from '../src/config';
import { featuresInBounds, osmRiversToGeoJSON, pickCities, pickLakes, simplifyLine, type FC } from './lib/geo';
import { historicLayers } from './lib/historic';
import { pickRivers, riverNames } from './lib/rivers';

const NE = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const OUT = 'public/data';
const [[w, s], [e, n]] = MAP_BOUNDS;

async function getJson(url: string, init?: RequestInit, timeoutMs = 300_000) {
  // A stalled server must fail (and reach any fallback) rather than hang the build.
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function simplifyFC(fc: FC<any, any>, tol: number) {
  for (const f of fc.features) {
    const g = f.geometry;
    if (g.type === 'LineString') g.coordinates = simplifyLine(g.coordinates, tol);
    if (g.type === 'MultiLineString') g.coordinates = g.coordinates.map((c: number[][]) => simplifyLine(c, tol));
  }
  return fc;
}

async function rivers() {
  try {
    // Only the listed rivers, by Hungarian or local name (the names hold no regex metacharacters).
    const names = riverNames().join('|');
    const q = `[out:json][timeout:300][bbox:${s},${w},${n},${e}];way[waterway=river][~"^name(:hu)?$"~"^(${names})$"];out tags geom qt;`;
    const osm = await getJson(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: q }) }, 330_000);
    // A remark (e.g. a runtime timeout) means a partial answer; an empty one means the name filter
    // failed. Either way the rivers would be incomplete: fall back.
    if (osm.remark) throw new Error(`Overpass answered with a remark: ${osm.remark}`);
    if (!osm.elements?.length) throw new Error('Overpass returned no river ways');
    console.log(`rivers: ${osm.elements.length} OSM ways`);
    return { fc: osmRiversToGeoJSON(osm, 0.002), source: 'OpenStreetMap' };
  } catch (err) {
    console.warn(`rivers: Overpass unavailable (${(err as Error).message}); using Natural Earth`);
    const feats = [];
    for (const f of ['ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe']) {
      const fc = featuresInBounds(await getJson(`${NE}${f}.geojson`), MAP_BOUNDS);
      feats.push(...fc.features.map((x: any) => ({
        type: 'Feature', properties: { name: x.properties.name_hu || x.properties.name || null, local: x.properties.name || null }, geometry: x.geometry,
      })));
    }
    return { fc: simplifyFC({ type: 'FeatureCollection', features: feats } as FC<any, any>, 0.002), source: 'Natural Earth' };
  }
}

mkdirSync(OUT, { recursive: true });
const write = (name: string, data: unknown) => {
  writeFileSync(`${OUT}/${name}`, JSON.stringify(data));
  console.log(`wrote ${OUT}/${name}`);
};

const r = await rivers();
const picked = pickRivers(r.fc, { endpoints: r.source === 'Natural Earth' });
write('rivers.geojson', picked.lines);
write('river-labels.geojson', picked.labels);
console.log(`rivers: kept ${picked.lines.features.map((f) => f.properties.name).join(', ')}`);
writeFileSync(`${OUT}/sources.json`, JSON.stringify({ rivers: r.source }));
if (process.argv.includes('rivers')) process.exit(0);

const lakeLayers = await Promise.all(['ne_10m_lakes', 'ne_10m_lakes_europe'].map((f) => getJson(`${NE}${f}.geojson`)));
write('lakes.geojson', pickLakes(lakeLayers, MAP_BOUNDS, 0.001));

const borders = featuresInBounds(await getJson(`${NE}ne_10m_admin_0_boundary_lines_land.geojson`), MAP_BOUNDS);
for (const f of borders.features) f.properties = {};
write('borders.geojson', simplifyFC(borders, 0.003));

const countries = featuresInBounds(await getJson(`${NE}ne_10m_admin_0_countries.geojson`), MAP_BOUNDS);
for (const f of countries.features as any[]) f.properties = { name: f.properties.NAME_EN, iso: f.properties.ADM0_A3 };
write('countries.geojson', simplifyFC(countries, 0.003));

write('cities.geojson', pickCities(await getJson(`${NE}ne_10m_populated_places.geojson`), MAP_BOUNDS, 90_000));
/*
 * HistoGIS (Austrian Academy of Sciences, CC BY 4.0): Anna Piechl / Peter Paul Marckhgott-Sanabria,
 * "Austro-Hungarian Empire Entities 1910" (Transleithania = the Lands of the Crown of Saint Stephen)
 * and "Austrian Empire Crownlands 1910" (Kingdom of Hungary proper, 1881–1918).
 */
const HISTOGIS = 'https://histogis.acdh.oeaw.ac.at/api/tempspatial/';
const simplifyPolys = (g: any) => ({
  type: 'MultiPolygon' as const,
  coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly: number[][][]) =>
    poly.map((ring) => simplifyLine(ring.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]), 0.002))
      .filter((ring) => ring.length >= 4)),
});
const transleithania = simplifyPolys((await getJson(`${HISTOGIS}9951/?format=json`)).geometry);
const hungaryProper = simplifyPolys((await getJson(`${HISTOGIS}9976/?format=json`)).geometry);
// The dimmed "outside" area reaches far past the pan limits so its edge never comes into view.
const MASK_FRAME: [[number, number], [number, number]] = [[0, 35], [42, 60]];
write('historic.geojson', historicLayers(transleithania, hungaryProper, MASK_FRAME));
