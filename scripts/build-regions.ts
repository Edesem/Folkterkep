/**
 * public/data/villages.json → public/data/dialects.geojson
 * Dialect regions: each village's area (≤ 25 km) merged by the sub-region (lib/dialects.ts) most
 * of its dances belong to, coloured in a shade of its main dialect; and the same areas merged by
 * main dialect, in its own colour. The app shows the main dialects until one is hovered or filtered.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Village } from '../src/types';
import { DIALECT_GROUPS, groupOf, toSubregions } from '../src/lib/dialects';
import { GROUP_SHADE, SHADE_CONFUSABLE, SHADES_PER_GROUP } from '../src/lib/style';
import { assignColors, buildDialectRegions, primaryDialect } from './lib/regions';

const REGION_RADIUS_KM = 25;
const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
const points = villages.map((v) => ({ dialect: primaryDialect(v.dances), lon: v.lon, lat: v.lat }));
const regions = buildDialectRegions(points, REGION_RADIUS_KM);
const groups = buildDialectRegions(
  points.map((p) => ({ ...p, dialect: p.dialect && (groupOf(p.dialect)?.id ?? null) })),
  REGION_RADIUS_KM,
);
// Each main dialect's colour, in a shade chosen so touching sub-regions stay apart.
DIALECT_GROUPS.forEach((g, gi) => {
  const features = regions.features.filter((f) => groupOf(f.properties.dialect) === g);
  const shades = assignColors({ type: 'FeatureCollection', features }, SHADES_PER_GROUP, SHADE_CONFUSABLE);
  for (const f of features) {
    f.properties.color = gi * SHADES_PER_GROUP + shades.get(f.properties.dialect)!;
    f.properties.group = g.id;
  }
  const main = groups.features.find((f) => f.properties.dialect === g.id);
  if (main) main.properties.color = gi * SHADES_PER_GROUP + GROUP_SHADE;
});
writeFileSync(
  'public/data/dialects.geojson',
  JSON.stringify({ ...regions, features: [...groups.features, ...regions.features] }),
);
console.log(`dialect regions: ${groups.features.length} main, ${regions.features.length} sub-regions`);
