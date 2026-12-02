/**
 * Builds the static base-map layers in public/data/:
 *   rivers.geojson   – the rivers that matter for dance geography (scripts/lib/rivers.ts), from OSM
 *                      (falls back to Natural Earth if Overpass is unreachable), named in Hungarian
 *   river-labels.geojson – where to label each of those rivers
 *   lakes.geojson    – lakes such as the Balaton, Fertő and Tisza-tó (Natural Earth lakes, global + Europe)
 *   borders.geojson  – present-day country borders (Natural Earth admin-0 boundary lines)
 *   cities.geojson   – major cities, labelled in Hungarian, outside the kingdom also in English (Natural Earth populated places)
 *   historic.geojson – the Kingdom of Hungary before 1918, incl. Croatia-Slavonia (HistoGIS)
 *
 * `npm run data:geo -- rivers` rebuilds only the two river files.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_BOUNDS } from '../src/config';
import {
  checkOverpass,
  featuresInBounds,
  osmRiversToGeoJSON,
  pickCities,
  insideMultiPolygon,
  pickLakes,
  simplifyLine,
  type Feature,
  type FC,
  type Geometry,
  type NELake,
  type NENamed,
  type NEPlace,
  type OverpassResponse,
  type Point,
} from './lib/geo';
import { historicLayers } from './lib/historic';
import { pickRivers, riverNames } from './lib/rivers';

const NE = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const OUT = 'public/data';
const [[w, s], [e, n]] = MAP_BOUNDS;

/** Fetches JSON and trusts it to have the shape `T` (these are well-known public datasets). */
async function getJson<T>(url: string, init?: RequestInit, timeoutMs = 300_000): Promise<T> {
  // A stalled server must fail (and reach any fallback) rather than hang the build.
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const res = await fetch(url, { ...init, signal });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

type Pos = number[];
/** Natural Earth line layers (rivers, borders): a LineString or MultiLineString per feature. */
type Lines = { type: 'LineString'; coordinates: Pos[] } | { type: 'MultiLineString'; coordinates: Pos[][] };
type Polygons = { type: 'Polygon'; coordinates: Pos[][] } | { type: 'MultiPolygon'; coordinates: Pos[][][] };

/** Simplifies every line in place. Features that are not lines are left as they are. */
function simplifyFC<P, G extends Geometry>(fc: FC<P, G>, tol: number): FC<P, G> {
  for (const f of fc.features) {
    const g = f.geometry as Geometry as Lines;
    if (g.type === 'LineString') g.coordinates = simplifyLine(g.coordinates, tol);
    if (g.type === 'MultiLineString') g.coordinates = g.coordinates.map((c) => simplifyLine(c, tol));
  }
  return fc;
}

async function rivers() {
  try {
    // Only the listed rivers, by Hungarian or local name (the names hold no regex metacharacters).
    const names = riverNames().join('|');
    const q = `[out:json][timeout:300][bbox:${s},${w},${n},${e}];way[waterway=river][~"^name(:hu)?$"~"^(${names})$"];out tags geom qt;`;
    const osm = await getJson<OverpassResponse>(
      OVERPASS,
      { method: 'POST', body: new URLSearchParams({ data: q }) },
      330_000,
    );
    checkOverpass(osm);
    console.log(`rivers: ${osm.elements.length} OSM ways`);
    return { fc: osmRiversToGeoJSON(osm, 0.002), source: 'OpenStreetMap' };
  } catch (err) {
    console.warn(`rivers: OpenStreetMap not used (${(err as Error).message}); using Natural Earth`);
    const feats: Feature<{ name: string | null; local: string | null }, Lines>[] = [];
    for (const f of ['ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe']) {
      const fc = featuresInBounds(await getJson<FC<NENamed, Lines>>(`${NE}${f}.geojson`), MAP_BOUNDS);
      feats.push(
        ...fc.features.map((x) => ({
          type: 'Feature' as const,
          properties: { name: x.properties.name_hu || x.properties.name || null, local: x.properties.name || null },
          geometry: x.geometry,
        })),
      );
    }
    return { fc: simplifyFC({ type: 'FeatureCollection', features: feats }, 0.002), source: 'Natural Earth' };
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

const lakeLayers = await Promise.all(
  ['ne_10m_lakes', 'ne_10m_lakes_europe'].map((f) => getJson<FC<NELake['properties'], Geometry>>(`${NE}${f}.geojson`)),
);
write('lakes.geojson', pickLakes(lakeLayers, MAP_BOUNDS, 0.001));

const borders = featuresInBounds(
  await getJson<FC<Record<string, unknown>, Lines>>(`${NE}ne_10m_admin_0_boundary_lines_land.geojson`),
  MAP_BOUNDS,
);
for (const f of borders.features) f.properties = {};
write('borders.geojson', simplifyFC(borders, 0.003));

const allCountries = featuresInBounds(
  await getJson<FC<{ NAME_EN: string; ADM0_A3: string }, Polygons>>(`${NE}ne_10m_admin_0_countries.geojson`),
  MAP_BOUNDS,
);
const countries = {
  ...allCountries,
  features: allCountries.features.map((f) => ({
    ...f,
    properties: { name: f.properties.NAME_EN, iso: f.properties.ADM0_A3 },
  })),
};
write('countries.geojson', simplifyFC(countries, 0.003));

/*
 * HistoGIS (Austrian Academy of Sciences, CC BY 4.0): Anna Piechl / Peter Paul Marckhgott-Sanabria,
 * "Austro-Hungarian Empire Entities 1910" (Transleithania = the Lands of the Crown of Saint Stephen)
 * and "Austrian Empire Crownlands 1910" (Kingdom of Hungary proper, 1881–1918).
 */
const HISTOGIS = 'https://histogis.acdh.oeaw.ac.at/api/tempspatial/';
const simplifyPolys = (g: Polygons) => ({
  type: 'MultiPolygon' as const,
  coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) =>
    poly
      .map((ring) =>
        simplifyLine(
          ring.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]),
          0.002,
        ),
      )
      .filter((ring) => ring.length >= 4),
  ),
});
const transleithania = simplifyPolys((await getJson<{ geometry: Polygons }>(`${HISTOGIS}9951/?format=json`)).geometry);
const hungaryProper = simplifyPolys((await getJson<{ geometry: Polygons }>(`${HISTOGIS}9976/?format=json`)).geometry);
// The dimmed "outside" area reaches far past the pan limits so its edge never comes into view.
const MASK_FRAME: [[number, number], [number, number]] = [
  [0, 35],
  [42, 60],
];
write('historic.geojson', historicLayers(transleithania, hungaryProper, MASK_FRAME));
// Cities outside Hungary proper (Vienna, Bucharest, and Zagreb in Croatia-Slavonia) get English names too.
write(
  'cities.geojson',
  pickCities(
    await getJson<FC<NEPlace['properties'], Point>>(`${NE}ne_10m_populated_places.geojson`),
    MAP_BOUNDS,
    90_000,
    (pos) => insideMultiPolygon(pos, hungaryProper.coordinates),
  ),
);
