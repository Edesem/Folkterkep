import type { Village } from '../types';
import { countryName, t } from './i18n';
import { esc } from './panel';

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

/** Listbox options for the search box: Hungarian name, then present-day name and country. */
export function renderSearchResults(villages: Village[]): string {
  if (!villages.length) return `<li class="no-results">${esc(t('noVillageFound'))}</li>`;
  return villages.map((v, i) => {
    const place = [v.local !== v.hu ? v.local : null, countryName(v.country)].filter(Boolean).join(', ');
    return `<li role="option" id="search-result-${i}" data-id="${esc(v.id)}" aria-selected="false">
      <span class="result-name">${esc(v.hu)}</span><span class="result-place">${esc(place)}</span>
    </li>`;
  }).join('');
}
