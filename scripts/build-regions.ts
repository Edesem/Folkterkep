/**
 * public/data/villages.json → public/data/dialects.geojson
 * Dialect regions, one per dialect sub-region (lib/dialects.ts): each village's area (≤ 25 km)
 * merged by the sub-region most of its dances belong to, coloured in a shade of its main dialect.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Village } from '../src/types';
import { DIALECT_GROUPS, groupOf, toSubregions } from '../src/lib/dialects';
import { SHADE_CONFUSABLE, SHADES_PER_GROUP } from '../src/lib/style';
import { assignColors, buildDialectRegions, primaryDialect } from './lib/regions';

const REGION_RADIUS_KM = 25;
const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
const regions = buildDialectRegions(villages.map((v) => ({ dialect: primaryDialect(v.dances), lon: v.lon, lat: v.lat })), REGION_RADIUS_KM);
// Each main dialect's colour, in a shade chosen so touching sub-regions stay apart.
DIALECT_GROUPS.forEach((g, gi) => {
  const features = regions.features.filter((f) => groupOf(f.properties.dialect) === g);
  const shades = assignColors({ type: 'FeatureCollection', features }, SHADES_PER_GROUP, SHADE_CONFUSABLE);
  for (const f of features) f.properties.color = gi * SHADES_PER_GROUP + shades.get(f.properties.dialect)!;
});
writeFileSync('public/data/dialects.geojson', JSON.stringify(regions));
console.log(`dialect regions: ${regions.features.length}`);
