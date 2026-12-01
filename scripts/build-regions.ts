/**
 * public/data/villages.json → public/data/dialects.geojson
 * Dialect regions, one per dialect sub-region (lib/dialects.ts): each village's area (≤ 25 km)
 * merged by the sub-region most of its dances belong to.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Village } from '../src/types';
import { toSubregions } from '../src/lib/dialects';
import { DIALECT_CONFUSABLE, DIALECT_PALETTE_SIZE } from '../src/lib/style';
import { assignColors, buildDialectRegions, primaryDialect } from './lib/regions';

const REGION_RADIUS_KM = 25;
const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
const regions = buildDialectRegions(villages.map((v) => ({ dialect: primaryDialect(v.dances), lon: v.lon, lat: v.lat })), REGION_RADIUS_KM);
const colors = assignColors(regions, DIALECT_PALETTE_SIZE, DIALECT_CONFUSABLE);
for (const f of regions.features) f.properties.color = colors.get(f.properties.dialect);
writeFileSync('public/data/dialects.geojson', JSON.stringify(regions));
console.log(`dialect regions: ${regions.features.length}`);
