import type { Village } from '../types';
import { countryName, t, tn } from './i18n';
import { esc } from './panel';

/** Lower-case, accent-free form of a name, so "szek" finds "Szék" and "mera" finds "Méra". */
export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('hu').trim();

/**
 * Villages whose Hungarian or present-day name contains the query, ignoring case and accents.
 * Exact name matches come first, then names starting with the query, then the rest; a match on
 * the Hungarian name beats the same kind of match on the present-day name; ties are alphabetical.
 */
export function searchVillages(villages: Village[], query: string, limit = 8): Village[] {
  const q = fold(query);
  if (!q) return [];
  // Exact, then prefix, then substring; within each, a Hungarian-name match beats a present-day one.
  const score = (name: string): number => {
    const n = fold(name);
    return n === q ? 0 : n.startsWith(q) ? 2 : n.includes(q) ? 4 : -1;
  };
  const rank = (v: Village): number => {
    const hu = score(v.hu);
    const local = score(v.local);
    if (hu < 0) return local < 0 ? -1 : local + 1;
    return local < 0 ? hu : Math.min(hu, local + 1);
  };
  return villages
    .map((v) => ({ v, r: rank(v) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.v.hu.localeCompare(b.v.hu, 'hu'))
    .slice(0, limit)
    .map((x) => x.v);
}

/**
 * Listbox options for the search box: Hungarian name, then present-day name and country, then
 * county and film count, which tell apart villages that share a name.
 */
export function renderSearchResults(villages: Village[]): string {
  if (!villages.length) return `<li class="no-results">${esc(t('noVillageFound'))}</li>`;
  return villages
    .map((v, i) => {
      const place = [v.local !== v.hu ? v.local : null, countryName(v.country)].filter(Boolean).join(', ');
      return `<li role="option" id="search-result-${i}" data-id="${esc(v.id)}" aria-selected="false">
      <span class="result-name">${esc(v.hu)}</span><span class="result-place">${esc(place)}</span>
      <span class="result-meta">${esc([v.county ? t('county', { name: v.county }) : null, tn('films', v.dances.length)].filter(Boolean).join(' · '))}</span>
    </li>`;
    })
    .join('');
}
