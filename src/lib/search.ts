import type { Village } from '../types';

/** Lower-case, accent-free form of a name, so "szek" finds "Szék" and "mera" finds "Méra". */
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('hu').trim();

/**
 * Villages whose Hungarian or present-day name contains the query, ignoring case and accents.
 * Exact name matches come first, then names starting with the query, then the rest; ties are
 * alphabetical by Hungarian name.
 */
export function searchVillages(villages: Village[], query: string, limit = 8): Village[] {
  const q = fold(query);
  if (!q) return [];
  const rank = (v: Village): number => {
    const names = [fold(v.hu), fold(v.local)];
    if (names.includes(q)) return 0;
    if (names.some((n) => n.startsWith(q))) return 1;
    return names.some((n) => n.includes(q)) ? 2 : -1;
  };
  return villages
    .map((v) => ({ v, r: rank(v) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.v.hu.localeCompare(b.v.hu, 'hu'))
    .slice(0, limit)
    .map((x) => x.v);
}
