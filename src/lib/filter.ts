import type { Bounds } from '../config';
import type { DanceRecord, Village } from '../types';

export interface DialectCount { name: string; count: number }

/** Number of villages per dance dialect, most common first, ties alphabetical (Hungarian collation). */
export function dialectCounts(villages: Village[]): DialectCount[] {
  const counts = new Map<string, number>();
  for (const v of villages) for (const d of v.dialects) counts.set(d, (counts.get(d) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'hu'));
}

/**
 * Whether a film has its original sound. The archive marks sound films with a "+" at the end of
 * the record id (e.g. "Ft.277.5+"); their YouTube titles end in "szinkron" (synchronised sound).
 */
export const hasAudio = (d: DanceRecord): boolean => /\+\s*$/.test(d.id) || /(?:^|[^\p{L}])szinkron[^\p{L}]*$/iu.test(d.name);

/**
 * Villages keeping only their sound films; villages without any sound film are dropped.
 * A village's dialects narrow to those of its remaining films, in their original order so the
 * main dialect stays first. A film without a dialect counts toward the village's main dialect.
 */
export function withAudioOnly(villages: Village[]): Village[] {
  const out: Village[] = [];
  for (const v of villages) {
    const dances = v.dances.filter(hasAudio);
    if (!dances.length) continue;
    if (dances.length === v.dances.length) { out.push(v); continue; }
    const main = v.dialects[0] ?? null;
    const dialects = v.dialects.filter((d) => dances.some((x) => (x.dialect ?? main) === d));
    out.push({ ...v, dances, dialects });
  }
  return out;
}

/** Villages having at least one of the selected dialects; all villages when nothing is selected. */
export function filterVillages(villages: Village[], selected: ReadonlySet<string>): Village[] {
  if (selected.size === 0) return villages;
  return villages.filter((v) => v.dialects.some((d) => selected.has(d)));
}

export function toGeoJSON(villages: Village[]) {
  return {
    type: 'FeatureCollection' as const,
    features: villages.map((v, i) => ({
      type: 'Feature' as const,
      id: i,
      properties: { id: v.id, name: v.hu, dances: v.dances.length, dialect: v.dialects[0] ?? null },
      geometry: { type: 'Point' as const, coordinates: [v.lon, v.lat] },
    })),
  };
}

/** Bounding box [[west, south], [east, north]] of the villages, or null when there are none. */
export function boundsOf(villages: Village[]): Bounds | null {
  if (!villages.length) return null;
  const lons = villages.map((v) => v.lon);
  const lats = villages.map((v) => v.lat);
  return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
}
