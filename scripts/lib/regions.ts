/**
 * Approximate dance-dialect regions derived from village locations.
 *
 * The archive tags each dance with a dialect but publishes no region boundaries, so each
 * village gets the area nearer to it than to any other village (its Voronoi cell), capped at
 * `radiusKm`, and the cells are merged per dialect. Villages without a dialect still take part,
 * so they keep neighbouring regions from spreading over them.
 */
import { Delaunay } from 'd3-delaunay';
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { DIALECT_GROUPS, groupOf } from '../../src/lib/dialects';
import { GROUP_SHADE, SHADE_CONFUSABLE, SHADES_PER_GROUP } from '../../src/lib/style';
import type { DanceRecord, Village } from '../../src/types';

export interface DialectPoint {
  dialect: string | null;
  lon: number;
  lat: number;
}
export interface RegionFeature {
  type: 'Feature';
  /** `group`: for a sub-region, its main dialect's id (main dialect regions have none). */
  properties: { dialect: string; villages: number; label: [number, number]; color?: number; group?: string };
  geometry: { type: 'MultiPolygon'; coordinates: MultiPolygon };
}
export interface RegionCollection {
  type: 'FeatureCollection';
  features: RegionFeature[];
}

/** Each village's area reaches at most this far (km). */
export const REGION_RADIUS_KM = 25;

/** The dialect most of a village's dances belong to (first one wins a tie). */
export function primaryDialect(dances: Pick<DanceRecord, 'dialect'>[]): string | null {
  const counts = new Map<string, number>();
  for (const d of dances) if (d.dialect) counts.set(d.dialect, (counts.get(d.dialect) ?? 0) + 1);
  let best: string | null = null;
  for (const [k, n] of counts) if (best === null || n > counts.get(best)!) best = k;
  return best;
}

/* Local equirectangular projection to kilometres — accurate enough across the Carpathian Basin. */
const LAT0 = 47;
const KX = 111.32 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110.57;
const project = (lon: number, lat: number): [number, number] => [lon * KX, lat * KY];
const unproject = ([x, y]: [number, number]): [number, number] => [
  Math.round((x / KX) * 1e5) / 1e5,
  Math.round((y / KY) * 1e5) / 1e5,
];

function circle([cx, cy]: [number, number], r: number, segments = 40): Polygon {
  const ring: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * 2 * Math.PI;
    ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  ring.push(ring[0]);
  return [ring];
}

export function buildDialectRegions(points: DialectPoint[], radiusKm: number): RegionCollection {
  const xy = points.map((p) => project(p.lon, p.lat));
  if (!xy.length) return { type: 'FeatureCollection', features: [] };
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const pad = radiusKm * 2;
  const voronoi = Delaunay.from(xy).voronoi([
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) + pad,
    Math.max(...ys) + pad,
  ]);

  const pieces = new Map<string, Polygon[]>();
  const counts = new Map<string, number>();
  const members = new Map<string, DialectPoint[]>();
  points.forEach((p, i) => {
    if (!p.dialect) return;
    counts.set(p.dialect, (counts.get(p.dialect) ?? 0) + 1);
    members.set(p.dialect, [...(members.get(p.dialect) ?? []), p]);
    const cell = voronoi.cellPolygon(i); // null for a duplicate location
    if (!cell) return;
    const clipped = polygonClipping.intersection([cell], circle(xy[i], radiusKm));
    if (clipped.length) pieces.set(p.dialect, [...(pieces.get(p.dialect) ?? []), ...clipped]);
  });

  const features: RegionFeature[] = [];
  for (const [dialect, polys] of pieces) {
    const merged = polygonClipping.union(polys[0], ...polys.slice(1));
    // Label on the member village nearest the members' mean: always inside the region.
    const ms = members.get(dialect)!;
    const mx = ms.reduce((t, p) => t + p.lon, 0) / ms.length;
    const my = ms.reduce((t, p) => t + p.lat, 0) / ms.length;
    const mid = ms.reduce((a, b) =>
      (b.lon - mx) ** 2 + (b.lat - my) ** 2 < (a.lon - mx) ** 2 + (a.lat - my) ** 2 ? b : a,
    );
    features.push({
      type: 'Feature',
      properties: { dialect, villages: counts.get(dialect) ?? 0, label: [mid.lon, mid.lat] },
      geometry: { type: 'MultiPolygon', coordinates: merged.map((poly) => poly.map((ring) => ring.map(unproject))) },
    });
  }
  features.sort((a, b) => a.properties.dialect.localeCompare(b.properties.dialect, 'hu'));
  return { type: 'FeatureCollection', features };
}

/** Lexicographic a < b for equal-length number tuples. */
function lexLess(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/** Do two regions touch? Checked on a slightly grown copy so shared Voronoi edges count. */
function touching(a: MultiPolygon, b: MultiPolygon): boolean {
  const bboxOf = (mp: MultiPolygon) => {
    let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const poly of mp)
      for (const [x, y] of poly[0]) {
        w = Math.min(w, x);
        s = Math.min(s, y);
        e = Math.max(e, x);
        n = Math.max(n, y);
      }
    return [w, s, e, n];
  };
  const [aw, as, ae, an] = bboxOf(a);
  const [bw, bs, be, bn] = bboxOf(b);
  const eps = 0.01;
  if (aw > be + eps || bw > ae + eps || as > bn + eps || bs > an + eps) return false;
  // Shared edges intersect in a zero-area line, so test against a version of b shifted by eps in each direction.
  for (const [dx, dy] of [
    [eps, 0],
    [-eps, 0],
    [0, eps],
    [0, -eps],
  ]) {
    const moved = b.map((poly) => poly.map((ring) => ring.map(([x, y]) => [x + dx, y + dy] as [number, number])));
    if (polygonClipping.intersection(a, moved).length) return true;
  }
  return false;
}

/**
 * Colour index per dialect (0 … paletteSize-1) such that touching regions never share a colour
 * nor take one of the `confusable` pairs (colours that fail colour-vision separation side by side).
 * Greedy graph colouring, most-connected regions first, preferring the least-used colour; if no
 * clean colour is left, the one with the fewest clashes is used. A region keeps its `preferred`
 * colour whenever that adds no clash, so the same region looks the same on another map.
 */
export function assignColors(
  fc: RegionCollection,
  paletteSize: number,
  confusable: [number, number][] = [],
  preferred: ReadonlyMap<string, number> = new Map(),
): Map<string, number> {
  const feats = fc.features;
  const neighbours = feats.map(() => new Set<number>());
  for (let i = 0; i < feats.length; i++) {
    for (let j = i + 1; j < feats.length; j++) {
      if (touching(feats[i].geometry.coordinates, feats[j].geometry.coordinates)) {
        neighbours[i].add(j);
        neighbours[j].add(i);
      }
    }
  }
  const clash = (a: number, b: number) =>
    a === b ? 10 : confusable.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? 1 : 0;

  // Colours with fewer confusable partners are easier to place next to others: try them first.
  const partners = (c: number) => confusable.filter(([x, y]) => x === c || y === c).length;
  const order = feats.map((_, i) => i).sort((a, b) => neighbours[b].size - neighbours[a].size);
  const color = new Array<number>(feats.length).fill(-1);
  const used = new Array<number>(paletteSize).fill(0);
  const costOf = (i: number, c: number) => {
    let cost = 0;
    for (const j of neighbours[i]) if (color[j] >= 0) cost += clash(c, color[j]);
    return cost;
  };
  const pick = (i: number) => {
    let best = -1;
    let bestKey: number[] = [];
    for (let c = 0; c < paletteSize; c++) {
      const key = [costOf(i, c), preferred.get(feats[i].properties.dialect) === c ? 0 : 1, partners(c), used[c]];
      if (best === -1 || lexLess(key, bestKey)) {
        best = c;
        bestKey = key;
      }
    }
    return best;
  };
  for (const i of order) {
    color[i] = pick(i);
    used[color[i]]++;
  }
  // Repair: recolour any region that still clashes with a neighbour while that lowers its cost.
  for (let pass = 0; pass < 20; pass++) {
    let changed = false;
    for (const i of order) {
      if (costOf(i, color[i]) === 0) continue;
      used[color[i]]--;
      const c = pick(i);
      if (costOf(i, c) < costOf(i, color[i])) {
        color[i] = c;
        changed = true;
      }
      used[color[i]]++;
    }
    if (!changed) break;
  }
  return new Map(feats.map((f, i) => [f.properties.dialect, color[i]]));
}

/**
 * The map's dialect regions for these villages (dialects already mapped to sub-regions): each
 * village's area (≤ `radiusKm`) merged by main dialect, in its own colour, then the same areas
 * merged by the sub-region most of its dances belong to, in a shade of its main dialect chosen so
 * touching sub-regions stay apart. Sub-regions name their main dialect in `group`. With `colorsFrom`,
 * each sub-region keeps its colour from that region set wherever it adds no clash.
 */
export function dialectRegionData(
  villages: Village[],
  radiusKm: number,
  colorsFrom?: RegionCollection,
): RegionCollection {
  const points = villages.map((v) => ({ dialect: primaryDialect(v.dances), lon: v.lon, lat: v.lat }));
  const regions = buildDialectRegions(points, radiusKm);
  const groups = buildDialectRegions(
    points.map((p) => ({ ...p, dialect: p.dialect && (groupOf(p.dialect)?.id ?? null) })),
    radiusKm,
  );
  const preferred = new Map(
    (colorsFrom?.features ?? []).map((f) => [f.properties.dialect, (f.properties.color ?? 0) % SHADES_PER_GROUP]),
  );
  DIALECT_GROUPS.forEach((g, gi) => {
    const features = regions.features.filter((f) => groupOf(f.properties.dialect) === g);
    const shades = assignColors({ type: 'FeatureCollection', features }, SHADES_PER_GROUP, SHADE_CONFUSABLE, preferred);
    for (const f of features) {
      f.properties.color = gi * SHADES_PER_GROUP + shades.get(f.properties.dialect)!;
      f.properties.group = g.id;
    }
    const main = groups.features.find((f) => f.properties.dialect === g.id);
    if (main) main.properties.color = gi * SHADES_PER_GROUP + GROUP_SHADE;
  });
  return { type: 'FeatureCollection', features: [...groups.features, ...regions.features] };
}
