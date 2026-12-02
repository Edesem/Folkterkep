import type { Bounds } from '../config';
import type { DanceRecord, Village } from '../types';
import { ISOLATES } from './dialects';

export interface DialectCount {
  name: string;
  count: number;
}

/** Number of villages per dance dialect, most common first, ties alphabetical (Hungarian collation). */
export function dialectCounts(villages: Village[]): DialectCount[] {
  const counts = new Map<string, number>();
  for (const v of villages) for (const d of v.dialects) counts.set(d, (counts.get(d) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'hu'));
}

/**
 * Whether a film has sound. Two archive markers say so: a "+" at the end of the record id (e.g.
 * "Ft.277.5+", a silent film given sound afterwards; its YouTube title ends in "szinkron"), and
 * the film type "Hangosfilm", which the data pipeline stores as `sound`. The titles are not in our data.
 */
export const hasAudio = (d: DanceRecord): boolean => d.sound === true || /\+\s*$/.test(d.id);

/**
 * Villages keeping only their sound films; villages without any sound film are dropped.
 * A village's dialects narrow to those its remaining films belong to, in their original order.
 * A film without a dialect adds none, so a village whose sound films have no dialect is shown
 * but not listed under any dialect.
 */
export function withAudioOnly(villages: Village[]): Village[] {
  const out: Village[] = [];
  for (const v of villages) {
    const dances = v.dances.filter(hasAudio);
    if (!dances.length) continue;
    const dialects = v.dialects.filter((d) => dances.some((x) => x.dialect === d));
    out.push({ ...v, dances, dialects });
  }
  return out;
}

/** Whether a village has one of the given dialects; `ISOLATES` matches villages with none. */
export const matches = (v: Village, dialects: ReadonlySet<string>): boolean =>
  v.dialects.length ? v.dialects.some((d) => dialects.has(d)) : dialects.has(ISOLATES);

/** Villages having at least one of the selected dialects; all villages when nothing is selected. */
export function filterVillages(villages: Village[], selected: ReadonlySet<string>): Village[] {
  if (selected.size === 0) return villages;
  return villages.filter((v) => matches(v, selected));
}

/** Number of villages having at least one of the given dialects (each village counted once). */
export const countMatching = (villages: Village[], dialects: ReadonlySet<string>): number =>
  villages.reduce((n, v) => n + (matches(v, dialects) ? 1 : 0), 0);

export function toGeoJSON(villages: Village[]) {
  return {
    type: 'FeatureCollection' as const,
    // The map source promotes `properties.id` (the village id) to the feature id.
    features: villages.map((v) => ({
      type: 'Feature' as const,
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
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

/** Distinct films among these villages: a film recorded in several villages counts once. */
export const countFilms = (villages: Village[]): number =>
  new Set(villages.flatMap((v) => v.dances.map((d) => d.id))).size;
