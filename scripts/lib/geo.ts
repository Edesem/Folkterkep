/** Helpers that turn OpenStreetMap / Natural Earth downloads into small map layers. */
import type { Bounds } from '../../src/config';

type Pos = number[];
export interface Geometry {
  type: string;
  coordinates: unknown;
}
export interface Feature<P = Record<string, unknown>, G extends Geometry = Geometry> {
  type: 'Feature';
  properties: P;
  geometry: G;
}
export interface FC<P = Record<string, unknown>, G extends Geometry = Geometry> {
  type: 'FeatureCollection';
  features: Feature<P, G>[];
}
interface LineString {
  type: 'LineString';
  coordinates: Pos[];
}
export interface Point {
  type: 'Point';
  coordinates: Pos;
}

/** Perpendicular distance from p to segment a–b (planar degrees; fine for simplification). */
function segDist(p: Pos, a: Pos, b: Pos): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas–Peucker line simplification (iterative, so long rivers cannot overflow the stack). */
export function simplifyLine(coords: Pos[], tolerance: number): Pos[] {
  if (coords.length < 3) return coords;
  const keep = new Uint8Array(coords.length);
  keep[0] = keep[coords.length - 1] = 1;
  const stack: [number, number][] = [[0, coords.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let max = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = segDist(coords[i], coords[s], coords[e]);
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (idx > 0 && max > tolerance) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return coords.filter((_, i) => keep[i]);
}

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** An Overpass API answer (`out geom`); `remark` is set when the answer is partial. */
export interface OverpassResponse {
  remark?: string;
  elements: OsmWay[];
}

export interface OsmWay {
  type: string;
  tags?: Record<string, string | undefined>;
  geometry?: { lat: number; lon: number }[];
}

/**
 * Throws unless an Overpass answer is complete and non-empty. A remark (e.g. a runtime timeout)
 * means a partial answer; no elements means the query matched nothing. Either way, fall back.
 */
export function checkOverpass(osm: { remark?: string; elements?: unknown[] }): void {
  if (osm.remark) throw new Error(`Overpass answered with a remark: ${osm.remark}`);
  if (!osm.elements?.length) throw new Error('Overpass returned no river ways');
}

/** Converts an Overpass `out geom` response of waterway ways into LineStrings named in Hungarian when known. */
export function osmRiversToGeoJSON(
  osm: { elements: OsmWay[] },
  tolerance: number,
): FC<{ name: string | null; local: string | null }, LineString> {
  const features: Feature<{ name: string | null; local: string | null }, LineString>[] = [];
  for (const el of osm.elements) {
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
    const coords = simplifyLine(
      el.geometry.map((g) => [round(g.lon), round(g.lat)]),
      tolerance,
    );
    if (coords.length < 2) continue;
    const t = el.tags ?? {};
    features.push({
      type: 'Feature',
      properties: { name: t['name:hu'] ?? t.name ?? null, local: t.name ?? null },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  return { type: 'FeatureCollection', features };
}

function* positions(c: unknown): Generator<Pos> {
  if (!Array.isArray(c) || c.length === 0) return;
  if (typeof c[0] === 'number') {
    yield c as Pos;
    return;
  }
  for (const x of c) yield* positions(x);
}

const inside = ([x, y]: Pos, [[w, s], [e, n]]: Bounds) => x >= w && x <= e && y >= s && y <= n;

export function featuresInBounds<P, G extends Geometry>(fc: FC<P, G>, bounds: Bounds): FC<P, G> {
  return {
    type: 'FeatureCollection',
    features: fc.features.filter((f) => {
      if (!f.geometry) return false;
      for (const p of positions(f.geometry.coordinates)) if (inside(p, bounds)) return true;
      return false;
    }),
  };
}

export type NEPlace = Feature<
  { NAME: string; NAME_EN?: string | null; NAME_ES?: string | null; NAME_HU?: string | null; POP_MAX: number },
  Point
>;

/**
 * Natural Earth's English name is the present-day name in the local language with its diacritics
 * (Târgu Mureș, where `NAME` has Tirgu Mures), except for these capitals, which English names its own way.
 */
const LOCAL_CAPITALS: Record<string, string> = { Belgrade: 'Beograd', Bucharest: 'București', Vienna: 'Wien' };

/**
 * Romanian names of the cities outside the kingdom that Romanian does not call by their local name
 * (Natural Earth has no Romanian names), keyed by Natural Earth's `NAME`.
 */
const RO_EXONYMS: Record<string, string> = {
  Vienna: 'Viena',
  Belgrade: 'Belgrad',
  Lviv: 'Liov',
  Chernivtsi: 'Cernăuți',
  Khmelnytskyy: 'Hmelnițki',
  'Kamyanets-Podilskyy': 'Camenița',
  Drohobych: 'Drohobîci',
};

/**
 * Natural Earth populated places inside the bounds with at least `minPop` inhabitants, labelled in
 * Hungarian, with the present-day name in the local language, and the English, Romanian and Spanish
 * names for those outside the kingdom (`inKingdom` false).
 */
export function pickCities(
  fc: FC<NEPlace['properties'], Point>,
  bounds: Bounds,
  minPop: number,
  inKingdom: (pos: Pos) => boolean = () => true,
): FC<{ name: string; local: string; en?: string; ro?: string; es?: string; pop: number }, Point> {
  return {
    type: 'FeatureCollection',
    features: fc.features
      .filter((f) => f.properties.POP_MAX >= minPop && inside(f.geometry.coordinates, bounds))
      .map((f) => {
        const local = LOCAL_CAPITALS[f.properties.NAME] ?? (f.properties.NAME_EN || f.properties.NAME);
        const hu = f.properties.NAME_HU || f.properties.NAME;
        const en = f.properties.NAME_EN || f.properties.NAME;
        return {
          type: 'Feature' as const,
          properties: {
            // A Hungarian name that only lengthens the present-day one (Klagenfurt am Wörthersee) is the same name.
            name: hu.startsWith(`${local} `) ? local : hu,
            local,
            // Outside the kingdom the other pages name a city in their own language (Vienna, Viena).
            ...(!inKingdom(f.geometry.coordinates) && {
              en,
              ro: RO_EXONYMS[f.properties.NAME] ?? local,
              es: f.properties.NAME_ES || en,
            }),
            pop: f.properties.POP_MAX,
          },
          geometry: { type: 'Point' as const, coordinates: f.geometry.coordinates.map(round) },
        };
      }),
  };
}

/** Natural Earth properties for a named feature (lakes, rivers): its local name and Hungarian name. */
export interface NENamed {
  name?: string | null;
  name_hu?: string | null;
}
export type NELake = Feature<NENamed, Geometry>;

/**
 * Natural Earth lakes inside the bounds as simplified MultiPolygons labelled in Hungarian.
 * Pass several layers (e.g. the global and the European lake files); a lake present in more
 * than one is kept once, by name.
 */
export function pickLakes(
  layers: FC<NELake['properties'], Geometry>[],
  bounds: Bounds,
  tolerance: number,
): FC<{ name: string | null; local: string | null }, { type: 'MultiPolygon'; coordinates: Pos[][][] }> {
  const seen = new Set<string>();
  const features: Feature<
    { name: string | null; local: string | null },
    { type: 'MultiPolygon'; coordinates: Pos[][][] }
  >[] = [];
  for (const layer of layers) {
    for (const f of featuresInBounds(layer, bounds).features) {
      const g = f.geometry as { type: string; coordinates: Pos[][] | Pos[][][] };
      if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') continue;
      const local = f.properties.name || null;
      if (local) {
        if (seen.has(local)) continue;
        seen.add(local);
      }
      const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as Pos[][][];
      const coordinates = polys
        .map((poly) =>
          poly
            .map((ring) =>
              simplifyLine(
                ring.map((p) => p.map(round)),
                tolerance,
              ),
            )
            .filter((ring) => ring.length >= 4),
        )
        .filter((poly) => poly.length > 0);
      if (!coordinates.length) continue;
      features.push({
        type: 'Feature',
        properties: { name: f.properties.name_hu || local, local },
        geometry: { type: 'MultiPolygon', coordinates },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Whether a ring (closed, [lon, lat]) contains the point: ray casting. */
function ringContains([x, y]: Pos, ring: Pos[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether a point lies in a MultiPolygon: inside a polygon's outer ring and in none of its holes. */
export function insideMultiPolygon(pos: Pos, polygons: Pos[][][]): boolean {
  return polygons.some(([outer, ...holes]) => ringContains(pos, outer) && !holes.some((h) => ringContains(pos, h)));
}
