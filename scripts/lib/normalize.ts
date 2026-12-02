/** Turns raw Néptánc Tudástár (neptanctudastar.abtk.hu) dance records into map-ready data. */

export interface Place {
  /** Hungarian (historical) name, e.g. "Magyarvista". */
  hu: string;
  /** Present-day official name, e.g. "Viştea". */
  local: string;
  /** Historical Hungarian county, e.g. "Kolozs". */
  county: string;
  /** ISO 3166-1 alpha-3 code of the present-day country. */
  country: string;
}

export interface Dance {
  id: string;
  name: string;
  year: number | null;
  youtube: string | null;
  dialect: string | null;
  type: string | null;
  /** Set (to `true`) only when the archive types the film as a sound film; left out otherwise. */
  sound?: true;
  collectors: string[];
  places: Place[];
}

export interface VillageGroup extends Place {
  key: string;
  dialects: string[];
  dances: Dance[];
}

interface Level {
  level_1?: { name: string; level_2?: { name: string }[] }[];
}
export interface RawDance {
  item_id: string;
  name?: string | null;
  _research_year?: number | null;
  media_video_youtube_code?: string | null;
  taxonomy_1?: Level | null;
  taxonomy_2?: Level | null;
  /** Film type: "Némafilm" (silent film) or "Hangosfilm" (sound film). */
  taxonomy_19?: Level | null;
  _filter_collectors?: string[] | null;
  location_1?: Level | null;
  location_2?: Level | null;
  location_3?: Level | null;
  location_4?: Level | null;
}

/** What the archive's search endpoint (`_msearch`) answers for one listing page; `S` is the record shape read. */
export interface ArchiveSearchResponse<S = RawDance> {
  responses: { hits: { total: { value: number }; hits: { _id: string; _source: S }[] } }[];
}

/** The archive's film type (`taxonomy_19`) for a sound film. */
export const SOUND_FILM = 'Hangosfilm';

const names = (l: Level | null | undefined): string[] => (l?.level_1 ?? []).map((x) => x.name);
/** Value at index i, or the last value when the list is shorter (one county shared by several villages). */
const at = (xs: string[], i: number): string => xs[Math.min(i, xs.length - 1)] ?? '';

export function parseDance(raw: RawDance): Dance {
  const hu = names(raw.location_1);
  const local = names(raw.location_2);
  const county = names(raw.location_3);
  const country = names(raw.location_4);
  return {
    id: raw.item_id,
    name: raw.name ?? '',
    year: raw._research_year ?? null,
    youtube: raw.media_video_youtube_code || null,
    dialect: names(raw.taxonomy_1)[0] ?? null,
    type: names(raw.taxonomy_2)[0] ?? null,
    // `taxonomy_19` holds one film type per record; `includes` also covers a record listing several.
    ...(names(raw.taxonomy_19).includes(SOUND_FILM) && { sound: true as const }),
    collectors: raw._filter_collectors ?? [],
    places: hu.map((name, i) => ({
      hu: name,
      local: at(local, i) || name,
      county: at(county, i),
      country: at(country, i),
    })),
  };
}

export const villageKey = (p: Place): string => `${p.hu}|${p.local}|${p.country}`;

export function groupByVillage(dances: Dance[]): VillageGroup[] {
  const map = new Map<string, VillageGroup>();
  for (const d of dances) {
    for (const p of d.places) {
      const key = villageKey(p);
      let v = map.get(key);
      if (!v) map.set(key, (v = { ...p, key, dialects: [], dances: [] }));
      v.dances.push(d);
      if (d.dialect && !v.dialects.includes(d.dialect)) v.dialects.push(d.dialect);
    }
  }
  return [...map.values()];
}
