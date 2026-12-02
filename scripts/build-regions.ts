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
import { dialectRegionData, REGION_RADIUS_KM } from './lib/regions';

const villages = toSubregions(JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[]);
const all = dialectRegionData(villages, REGION_RADIUS_KM);
// The sound regions keep the colours the sub-regions have with all films where they can.
const sound = dialectRegionData(withAudioOnly(villages), REGION_RADIUS_KM, all);
for (const [file, fc, from] of [
  ['dialects.geojson', all, villages.length],
  ['dialects-sound.geojson', sound, withAudioOnly(villages).length],
] as const) {
  writeFileSync(`public/data/${file}`, JSON.stringify(fc));
  const mains = fc.features.filter((f) => !f.properties.group).length;
  console.log(`${file}: ${mains} main, ${fc.features.length - mains} sub-regions from ${from} villages`);
}
