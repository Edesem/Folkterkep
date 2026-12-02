import type { Village } from '../types';
import { hasAudio } from './filter';
import { displayType, huTypeName } from './i18n';
import { fold } from './search';

/** A dance type found by search: picking it filters the map to the villages with films of it. */
export interface DanceTypeMatch {
  /** The archive's English type name, as stored on the films. */
  type: string;
  /** Name in the interface language. */
  name: string;
  /** Villages in the pool with a film of this type. */
  villages: number;
}

/** Queries shorter than this find no dance type: two letters match too many names. */
const MIN_TYPE_QUERY = 3;

/** The dance types the films of these villages have. */
export const knownTypes = (villages: Village[]): Set<string> =>
  new Set(villages.flatMap((v) => v.dances.flatMap((d) => (d.type ? [d.type] : []))));

/**
 * Dance types whose English or Hungarian archive name contains the query, ignoring case and accents:
 * exact names first, then names starting with the query, then the rest; within each, the most
 * widespread first (ties alphabetical). Only types with films in `pool`.
 */
export function searchDanceTypes(pool: Village[], query: string, limit = 3): DanceTypeMatch[] {
  const q = fold(query);
  if (q.length < MIN_TYPE_QUERY) return [];
  const villages = new Map<string, number>();
  for (const v of pool) for (const type of knownTypes([v])) villages.set(type, (villages.get(type) ?? 0) + 1);
  const score = (name: string) => {
    const n = fold(name);
    return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3;
  };
  return [...villages]
    .map(([type, n]) => ({ type, n, rank: Math.min(score(type), score(huTypeName(type))) }))
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || b.n - a.n || a.type.localeCompare(b.type, 'hu'))
    .slice(0, limit)
    .map(({ type, n }) => ({ type, name: displayType(type), villages: n }));
}

/**
 * Villages keeping only their films of this dance type; villages without one are dropped, and a
 * village's dialects narrow to those its remaining films belong to. No type: the villages as they are.
 */
export function withDanceType(villages: Village[], type: string | null): Village[] {
  if (!type) return villages;
  const out: Village[] = [];
  for (const v of villages) {
    const dances = v.dances.filter((d) => d.type === type);
    if (!dances.length) continue;
    out.push({ ...v, dances, dialects: v.dialects.filter((id) => dances.some((d) => d.dialect === id)) });
  }
  return out;
}

/** The film filters: sound films only, and one dance type (null: all). */
export interface FilmFilters {
  audio: boolean;
  type: string | null;
}

/**
 * The film filters to switch to so that `v` (unfiltered) is shown: as they are when one of its films
 * passes them; else without the sound filter if its type still matches; else without the type,
 * keeping the sound filter if the village has a sound film; else neither.
 */
export function filtersToShow(v: Village, { audio, type }: FilmFilters): FilmFilters {
  const passes = (a: boolean, t: string | null) => v.dances.some((d) => (!a || hasAudio(d)) && (!t || d.type === t));
  if (passes(audio, type)) return { audio, type };
  if (type && passes(false, type)) return { audio: false, type };
  return { audio: audio && passes(true, null), type: null };
}
