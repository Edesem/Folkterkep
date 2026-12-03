import type { Village } from '../types';
import type { DanceTypeMatch } from './dance-types';
import { DIALECT_GROUPS } from './dialects';
import { countMatching } from './filter';
import { countryName, displayDialect, displayGroup, t, tn } from './i18n';
import { esc } from './panel';
import { capitalise } from './text';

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

/** A dance dialect found by search: picking it filters the map to its villages. */
export interface DialectMatch {
  /** Sub-region or main-dialect id. */
  id: string;
  /** Name in the interface language. */
  name: string;
  /** Sub-region ids it stands for (a main dialect: its sub-regions that have villages). */
  dialects: string[];
  /** Villages in `pool` with any of them. */
  villages: number;
}

/** Queries shorter than this find no dialect: two letters match too many names. */
const MIN_DIALECT_QUERY = 3;

/**
 * Dance dialects whose English or Hungarian name (or archive tag) contains the query, ignoring case
 * and accents, main dialects first. Only dialects with villages in `pool`.
 */
export function searchDialects(pool: Village[], query: string, limit = 3): DialectMatch[] {
  const q = fold(query);
  if (q.length < MIN_DIALECT_QUERY) return [];
  const hit = (...names: string[]) => names.some((n) => fold(n).includes(q));
  const has = (id: string) => pool.some((v) => v.dialects.includes(id));
  const found: DialectMatch[] = [];
  const add = (id: string, name: string, dialects: string[]) => {
    if (dialects.length) found.push({ id, name, dialects, villages: countMatching(pool, new Set(dialects)) });
  };
  for (const g of DIALECT_GROUPS) {
    if (hit(g.en, g.hu, g.ro, g.es)) add(g.id, displayGroup(g), g.subs.map((x) => x.id).filter(has));
  }
  for (const g of DIALECT_GROUPS) {
    for (const x of g.subs)
      if (hit(x.en, x.hu, x.ro, x.es, ...x.tags) && has(x.id)) add(x.id, displayDialect(x.id), [x.id]);
  }
  return found.slice(0, limit);
}

/**
 * Listbox options for the search box: villages (Hungarian name, then present-day name and country,
 * then county and film count, which tell apart villages that share a name), then matching dance
 * dialects, then dance types. Villages come first so a village typed in full ("Szék") keeps Enter
 * even when a dialect contains its name ("Székelyföld").
 */
export function renderSearchResults(
  villages: Village[],
  dialects: DialectMatch[] = [],
  types: DanceTypeMatch[] = [],
): string {
  if (!villages.length && !dialects.length && !types.length)
    return `<li class="no-results"><span class="no-results-title">${esc(t('noVillageFound'))}</span><span class="no-results-hint">${esc(t('searchHint'))}</span></li>`;
  const dialectOptions = dialects.map(
    (
      d,
      j,
    ) => `<li role="option" id="search-result-${j + villages.length}" data-dialect="${esc(d.id)}" aria-selected="false">
      <span class="result-name">${esc(d.name)}</span><span class="result-meta">${esc(`${t('danceDialect')} · ${tn('villages', d.villages)}`)}</span>
    </li>`,
  );
  const typeOptions = types.map(
    (
      d,
      k,
    ) => `<li role="option" id="search-result-${k + villages.length + dialects.length}" data-type="${esc(d.type)}" aria-selected="false">
      <span class="result-name">${esc(capitalise(d.name))}</span><span class="result-meta">${esc(`${t('recType')} · ${tn('villages', d.villages)}`)}</span>
    </li>`,
  );
  const villageOptions = villages.map((v, i) => {
    const place = [v.local !== v.hu ? v.local : null, countryName(v.country)].filter(Boolean).join(', ');
    return `<li role="option" id="search-result-${i}" data-id="${esc(v.id)}" aria-selected="false">
      <span class="result-name">${esc(v.hu)}</span><span class="result-place">${esc(place)}</span>
      <span class="result-meta">${esc([v.county ? t('county', { name: v.county }) : null, tn('films', v.dances.length)].filter(Boolean).join(' · '))}</span>
    </li>`;
  });
  return [...villageOptions, ...dialectOptions, ...typeOptions].join('');
}
