/** Offline geocoding of archive villages against GeoNames country dumps. */
import { villageKey, type Place } from './normalize';

export interface GazEntry {
  name: string;
  alt: string[];
  lat: number;
  lon: number;
  country: string;
  pop: number;
}
export type GazIndex = Map<string, GazEntry[]>;
export interface LatLon {
  lat: number;
  lon: number;
}

/** ISO alpha-3 (as used by the archive) → alpha-2 (as used by GeoNames). */
const ISO3_TO_2: Record<string, string> = {
  HUN: 'HU',
  ROU: 'RO',
  SVK: 'SK',
  UKR: 'UA',
  SRB: 'RS',
  HRV: 'HR',
  AUT: 'AT',
  SVN: 'SI',
  POL: 'PL',
  MDA: 'MD',
};

export const normalizeName = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Parses one line of a GeoNames dump; only populated places (feature class P) are kept. */
export function parseGeonamesLine(line: string): GazEntry | null {
  const f = line.split('\t');
  if (f[6] !== 'P') return null;
  return {
    name: f[1],
    alt: f[3] ? f[3].split(',') : [],
    lat: Number(f[4]),
    lon: Number(f[5]),
    country: f[8],
    pop: Number(f[14]) || 0,
  };
}

export function buildIndex(entries: Iterable<GazEntry>): GazIndex {
  const idx: GazIndex = new Map();
  for (const e of entries) {
    const keys = new Set([e.name, ...e.alt].map(normalizeName).filter(Boolean));
    for (const k of keys) {
      const list = idx.get(k);
      if (list) list.push(e);
      else idx.set(k, [e]);
    }
  }
  return idx;
}

function candidates(p: Place, idx: GazIndex): GazEntry[] {
  const cc = ISO3_TO_2[p.country];
  const look = (name: string) => idx.get(normalizeName(name)) ?? [];
  const inCountry = (xs: GazEntry[]) => (cc ? xs.filter((e) => e.country === cc) : xs);
  for (const list of [inCountry(look(p.local)), inCountry(look(p.hu)), look(p.local), look(p.hu)]) {
    if (list.length) return list;
  }
  return [];
}

const dist2 = (a: LatLon, b: LatLon) =>
  (a.lat - b.lat) ** 2 + ((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) ** 2;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * Resolves each place to coordinates. Places with a single match anchor their county;
 * ambiguous names then take the match nearest that county anchor, or the most populous one.
 */
export function geocodePlaces(places: Place[], idx: GazIndex): { coords: Map<string, LatLon>; unresolved: Place[] } {
  const coords = new Map<string, LatLon>();
  const unresolved: Place[] = [];
  const ambiguous: [Place, GazEntry[]][] = [];
  const byCounty = new Map<string, LatLon[]>();

  for (const p of places) {
    const key = villageKey(p);
    if (coords.has(key)) continue;
    const c = candidates(p, idx);
    if (c.length === 0) unresolved.push(p);
    else if (c.length === 1) {
      const ll = { lat: c[0].lat, lon: c[0].lon };
      coords.set(key, ll);
      byCounty.set(p.county, [...(byCounty.get(p.county) ?? []), ll]);
    } else ambiguous.push([p, c]);
  }

  for (const [p, c] of ambiguous) {
    const pts = byCounty.get(p.county);
    let best: GazEntry;
    if (pts?.length) {
      const anchor = { lat: median(pts.map((x) => x.lat)), lon: median(pts.map((x) => x.lon)) };
      best = c.reduce((a, b) => (dist2(b, anchor) < dist2(a, anchor) ? b : a));
    } else {
      best = c.reduce((a, b) => (b.pop > a.pop ? b : a));
    }
    coords.set(villageKey(p), { lat: best.lat, lon: best.lon });
  }
  return { coords, unresolved };
}
