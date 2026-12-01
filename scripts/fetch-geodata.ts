/**
 * Builds the static base-map layers in public/data/:
 *   rivers.geojson   – every OSM waterway=river (falls back to Natural Earth if Overpass is unreachable)
 *   borders.geojson  – present-day country borders (Natural Earth admin-0 boundary lines)
 *   cities.geojson   – major cities, labelled in Hungarian (Natural Earth populated places)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_BOUNDS } from '../src/config';
import { featuresInBounds, osmRiversToGeoJSON, pickCities, simplifyLine, type FC } from './lib/geo';

const NE = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const OUT = 'public/data';
const [[w, s], [e, n]] = MAP_BOUNDS;

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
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
    const q = `[out:json][timeout:900][maxsize:1073741824][bbox:${s},${w},${n},${e}];way[waterway=river];out tags geom qt;`;
    const osm = await getJson(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: q }) });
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
write('rivers.geojson', r.fc);

const borders = featuresInBounds(await getJson(`${NE}ne_10m_admin_0_boundary_lines_land.geojson`), MAP_BOUNDS);
for (const f of borders.features) f.properties = {};
write('borders.geojson', simplifyFC(borders, 0.003));

const countries = featuresInBounds(await getJson(`${NE}ne_10m_admin_0_countries.geojson`), MAP_BOUNDS);
for (const f of countries.features as any[]) f.properties = { name: f.properties.NAME_EN, iso: f.properties.ADM0_A3 };
write('countries.geojson', simplifyFC(countries, 0.003));

write('cities.geojson', pickCities(await getJson(`${NE}ne_10m_populated_places.geojson`), MAP_BOUNDS, 90_000));
writeFileSync(`${OUT}/sources.json`, JSON.stringify({ rivers: r.source }));
