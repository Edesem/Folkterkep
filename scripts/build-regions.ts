/**
 * public/data/villages.json → public/data/dialects.geojson, public/data/dialects-sound.geojson
 * Dialect regions: each village's area (≤ 25 km) merged by the sub-region (lib/dialects.ts) most
 * of its dances belong to, coloured in a shade of its main dialect; and the same areas merged by
 * main dialect, in its own colour. The app shows the main dialects until one is hovered or filtered.
 * The sound file is built from the sound films only (lib/filter.ts), for the "With sound only" view.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Village } from '../src/types';
import { toSubregions } from '../src/lib/dialects';
import { withAudioOnly } from '../src/lib/filter';
import { dialectRegionData } from './lib/regions';

const REGION_RADIUS_KM = 25;
const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
for (const [file, from] of [
  ['dialects.geojson', villages],
  ['dialects-sound.geojson', withAudioOnly(villages)],
] as const) {
  const fc = dialectRegionData(from, REGION_RADIUS_KM);
  writeFileSync(`public/data/${file}`, JSON.stringify(fc));
  const mains = fc.features.filter((f) => !f.properties.group).length;
  console.log(`${file}: ${mains} main, ${fc.features.length - mains} sub-regions from ${from.length} villages`);
}
