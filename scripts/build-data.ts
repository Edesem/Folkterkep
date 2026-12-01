/**
 * data/raw/dances.json (from scrape-dances.ts) + GeoNames → public/data/villages.json
 * Villages that cannot be located are listed in data/unresolved.json; add coordinates for
 * them to data/geocode-overrides.json ({"<Hungarian name>|<present name>|<ISO3>": [lat, lon]}).
 */
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { MAP_BOUNDS } from '../src/config';
import type { Village } from '../src/types';
import { buildIndex, geocodePlaces, parseGeonamesLine, type GazEntry } from './lib/geocode';
import { groupByVillage, parseDance, type RawDance } from './lib/normalize';
import { assignColors, buildDialectRegions, primaryDialect } from './lib/regions';
import { DIALECT_CONFUSABLE, DIALECT_PALETTE_SIZE } from '../src/lib/style';

const COUNTRIES = ['HU', 'RO', 'SK', 'UA', 'RS', 'HR', 'AT', 'SI'];
const GN_DIR = 'data/raw/geonames';

async function gazetteer(): Promise<GazEntry[]> {
  mkdirSync(GN_DIR, { recursive: true });
  const out: GazEntry[] = [];
  for (const cc of COUNTRIES) {
    const txt = `${GN_DIR}/${cc}.txt`;
    if (!existsSync(txt)) {
      const res = await fetch(`https://download.geonames.org/export/dump/${cc}.zip`);
      if (!res.ok) throw new Error(`GeoNames ${cc}: HTTP ${res.status}`);
      writeFileSync(`${GN_DIR}/${cc}.zip`, Buffer.from(await res.arrayBuffer()));
      execFileSync('unzip', ['-o', '-q', `${GN_DIR}/${cc}.zip`, `${cc}.txt`, '-d', GN_DIR]);
    }
    for await (const line of createInterface({ input: createReadStream(txt) })) {
      const e = parseGeonamesLine(line);
      if (e) out.push(e);
    }
  }
  return out;
}

const raw: RawDance[] = JSON.parse(readFileSync('data/raw/dances.json', 'utf8'));
const dances = raw.map(parseDance).filter((d) => d.places.length > 0);
const groups = groupByVillage(dances);
const { coords, unresolved } = geocodePlaces(groups, buildIndex(await gazetteer()));

const overrides: Record<string, [number, number]> = existsSync('data/geocode-overrides.json')
  ? JSON.parse(readFileSync('data/geocode-overrides.json', 'utf8')) : {};
for (const [key, [lat, lon]] of Object.entries(overrides)) coords.set(key, { lat, lon });

const [[w, s], [e, n]] = MAP_BOUNDS;
const villages: Village[] = [];
const outside: string[] = [];
for (const g of groups) {
  const c = coords.get(g.key);
  if (!c) continue;
  if (c.lon < w || c.lon > e || c.lat < s || c.lat > n) { outside.push(g.key); continue; }
  villages.push({
    id: g.key, hu: g.hu, local: g.local, county: g.county, country: g.country, lat: c.lat, lon: c.lon,
    dialects: g.dialects,
    dances: g.dances.map(({ places: _places, ...d }) => d), // eslint-disable-line @typescript-eslint/no-unused-vars
  });
}
villages.sort((a, b) => a.hu.localeCompare(b.hu, 'hu'));

const missing = unresolved.map((p) => p.hu + '|' + p.local + '|' + p.country).filter((k) => !overrides[k]);
writeFileSync('public/data/villages.json', JSON.stringify(villages));

/* Dialect regions: each village's area (≤ 25 km) merged by the dialect most of its dances belong to. */
const REGION_RADIUS_KM = 25;
const regions = buildDialectRegions(villages.map((v) => ({ dialect: primaryDialect(v.dances), lon: v.lon, lat: v.lat })), REGION_RADIUS_KM);
const colors = assignColors(regions, DIALECT_PALETTE_SIZE, DIALECT_CONFUSABLE);
for (const f of regions.features) f.properties.color = colors.get(f.properties.dialect);
writeFileSync('public/data/dialects.geojson', JSON.stringify(regions));
console.log(`dialect regions: ${regions.features.length}`);
writeFileSync('data/unresolved.json', JSON.stringify({ unresolved: missing, outsideBounds: outside }, null, 2) + '\n');
const placed = villages.reduce((t, v) => t + v.dances.length, 0);
console.log(`${dances.length} dances → ${groups.length} villages; mapped ${villages.length} villages (${placed} dance entries)`);
console.log(`unresolved: ${missing.length}, outside bounds: ${outside.length} (see data/unresolved.json)`);
