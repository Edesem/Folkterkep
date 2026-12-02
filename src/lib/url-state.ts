/**
 * What the address bar holds, so a view can be shared or bookmarked and survives a reload: the open
 * village (`v`, its id), the dialect filter (`d`, repeated), the sound filter (`sound=1`), the dance
 * type filter (`type`, the archive's English type name), the all-sub-dialects map view (`subs=1`) and the open film (`film`, its YouTube id). Other parameters (`lang`, `theme`) are left as they are.
 */
export interface UrlState {
  village: string | null;
  dialects: string[];
  sound: boolean;
  /** Dance type the films are filtered to, or null for all. */
  type: string | null;
  /** Draw every sub-dialect region instead of the main dialects (`subs=1`). */
  subs: boolean;
  film: string | null;
}

const KEYS = ['v', 'd', 'sound', 'type', 'subs', 'film'] as const;

/**
 * Read the state from a query string. Dialects and dance types the data does not have are dropped;
 * a film needs a village.
 */
export function parseUrlState(
  search: string,
  knownDialects: ReadonlySet<string>,
  knownTypes: ReadonlySet<string> = new Set(),
): UrlState {
  const params = new URLSearchParams(search);
  const village = params.get('v') || null;
  const type = params.get('type');
  return {
    village,
    dialects: [...new Set(params.getAll('d'))].filter((d) => knownDialects.has(d)),
    sound: params.get('sound') === '1',
    type: type && knownTypes.has(type) ? type : null,
    subs: params.get('subs') === '1',
    film: (village && params.get('film')) || null,
  };
}

/** The query string with this state written in, keeping the other parameters; '' when nothing is left. */
export function writeUrlState(search: string, state: UrlState): string {
  const params = new URLSearchParams(search);
  for (const k of KEYS) params.delete(k);
  if (state.village) params.set('v', state.village);
  for (const d of state.dialects) params.append('d', d);
  if (state.sound) params.set('sound', '1');
  if (state.type) params.set('type', state.type);
  if (state.subs) params.set('subs', '1');
  if (state.village && state.film) params.set('film', state.film);
  const q = params.toString();
  return q ? `?${q}` : '';
}
