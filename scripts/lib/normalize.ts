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

/**
 * Present-day names the archive gets wrong for every film of a village, so no film can settle them:
 * Farkaslaka is Lupeni (the archive pairs it with its neighbours Corund and Ghindari), and
 * Nádasdaróc is Dorolțu (the archive gives the city Cluj).
 */
const LOCAL_NAME_FIXES: Record<string, string> = { Farkaslaka: 'Lupeni', Nádasdaróc: 'Dorolțu' };

/**
 * The archive sorts each location field of a multi-village film on its own, so pairing them by
 * position can give a village another village's present-day name (Farkaslaka with Corund, Korond
 * with Lupeni). Re-pair such films using the place each Hungarian name has in single-village films
 * (the most common one), when the film lists that present-day name too.
 */
export function repairPlaces(dances: Dance[]): Dance[] {
  const seen = new Map<string, Map<string, { place: Place; n: number }>>();
  for (const d of dances) {
    if (d.places.length !== 1) continue;
    const p = d.places[0];
    const variants = seen.get(p.hu) ?? new Map<string, { place: Place; n: number }>();
    const key = `${p.local}|${p.county}|${p.country}`;
    variants.set(key, { place: p, n: (variants.get(key)?.n ?? 0) + 1 });
    seen.set(p.hu, variants);
  }
  const known = new Map(
    [...seen].map(([hu, variants]) => [hu, [...variants.values()].sort((a, b) => b.n - a.n)[0].place]),
  );
  return dances.map((d) => {
    const places = d.places;
    const locals = new Set(places.map((p) => p.local));
    const countries = new Set(places.map((p) => p.country));
    // Fewer present-day names than Hungarian ones: the last one was repeated for the rest (see `at`).
    const short = locals.size < places.length;
    const settled = places.map((p) => {
      const k = places.length > 1 ? known.get(p.hu) : undefined;
      // Only within the countries the film gives: Orava and Spiš lie on both sides of a border.
      return k && countries.has(k.country) && (locals.has(k.local) || short) ? { ...k } : null;
    });
    // One Hungarian name left without a known place and one present-day name left unused: they
    // belong together (Andrásháza is Rădaia once its neighbours have Băgara, Viştea and Mera).
    const open = settled.flatMap((q, i) => (q ? [] : [i]));
    const unused = [...locals].filter((l) => !settled.some((q) => q?.local === l));
    if (places.length > 1 && open.length === 1 && unused.length === 1) {
      settled[open[0]] = { ...places[open[0]], local: unused[0] };
    }
    const repaired = places.map((p, i) => {
      const q = settled[i] ?? p;
      const local = LOCAL_NAME_FIXES[q.hu];
      return local ? { ...q, local } : q;
    });
    return repaired.every((p, i) => p === d.places[i]) && repaired.length === d.places.length
      ? d
      : { ...d, places: repaired };
  });
}

/** Distance in km between two points (equirectangular: fine at village scale). */
const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number => {
  const r = Math.PI / 180;
  return 6371 * Math.hypot((b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), (b.lat - a.lat) * r);
};

/** Records closer than this with the same Hungarian name are one village spelt two ways. */
const SAME_PLACE_KM = 2;

/** Whether `a` becomes `b` by adding, dropping or changing at most one letter. */
const oneLetterApart = (a: string, b: string): boolean => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, skip: number) => x.slice(i + skip);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1);
};

/** Shorter names are too alike to merge on one differing letter. */
const MIN_SPELLING_VARIANT_LENGTH = 5;

/**
 * Names of one place: they differ only in the spaces around a dash (Szádvárborsa - Borzova,
 * Szádvárborsa-Borzova) or, in names of 5 letters or more, in one letter (Lipót, the old spelling Lipótt).
 */
const sameName = (a: string, b: string): boolean => {
  const norm = (x: string) => x.replace(/\s*[-–—]\s*/g, '-');
  const [x, y] = [norm(a), norm(b)];
  return x === y || (Math.min(x.length, y.length) >= MIN_SPELLING_VARIANT_LENGTH && oneLetterApart(x, y));
};

/**
 * Merge records of one Hungarian name that sit on the same point (the archive spells the present-day
 * name two ways: Luna and Lunca de Jos, Magyarpalatka and Pălatca) into the one with the most films,
 * so a village is one dot. The kept record keeps its id; the others' films and dialects join it.
 */
export function mergeSamePlace<
  V extends { hu: string; lat: number; lon: number; dialects: string[]; dances: { id: string }[] },
>(villages: V[]): V[] {
  const groups: V[][] = [];
  for (const v of villages) {
    const g = groups.find((x) => sameName(x[0].hu, v.hu) && km(x[0], v) < SAME_PLACE_KM);
    if (g) g.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => {
    if (g.length === 1) return g[0];
    const [main, ...rest] = [...g].sort((a, b) => b.dances.length - a.dances.length);
    const all = [main, ...rest];
    return {
      ...main,
      dialects: [...new Set(all.flatMap((v) => v.dialects))],
      // A film naming both spellings of the village is listed once.
      dances: [...new Map(all.flatMap((v) => v.dances).map((d) => [d.id, d])).values()],
    };
  });
}

/** Records closer than this sit on one point: one dot would hide the others. */
const SAME_POINT_KM = 0.05;

/** Degrees of latitude per km. */
const LAT_PER_KM = 180 / (Math.PI * 6371);

/**
 * Different villages the archive places on one point (hamlets on their municipality's point:
 * Hidegségpatak and Setétpataka on Gyimesközéplok) would share one dot, so only one could be
 * clicked. Keep the one with the most films on the point and ring the others around it, `radiusKm`
 * away, starting north and going clockwise. The order (most films, then name) makes every run
 * place them the same way.
 */
export function spreadSamePoint<V extends { hu: string; lat: number; lon: number; dances: unknown[] }>(
  villages: V[],
  radiusKm: number,
): V[] {
  const groups: V[][] = [];
  for (const v of villages) {
    const g = groups.find((x) => km(x[0], v) < SAME_POINT_KM);
    if (g) g.push(v);
    else groups.push([v]);
  }
  const moved = new Map<V, V>();
  for (const g of groups) {
    if (g.length < 2) continue;
    const [centre, ...ring] = [...g].sort(
      (a, b) => b.dances.length - a.dances.length || a.hu.localeCompare(b.hu, 'hu'),
    );
    ring.forEach((v, i) => {
      const angle = (2 * Math.PI * i) / ring.length;
      const lat = centre.lat + radiusKm * Math.cos(angle) * LAT_PER_KM;
      const lon = centre.lon + (radiusKm * Math.sin(angle) * LAT_PER_KM) / Math.cos((centre.lat * Math.PI) / 180);
      moved.set(v, { ...v, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) });
    });
  }
  return villages.map((v) => moved.get(v) ?? v);
}

/** Drop the films whose YouTube video is on the hidden list (see hidden-films.ts). */
export function dropHiddenFilms(dances: Dance[], hidden: readonly string[]): Dance[] {
  const set = new Set(hidden);
  return dances.filter((d) => !d.youtube || !set.has(d.youtube));
}
