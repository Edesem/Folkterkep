/**
 * The rivers that matter for Hungarian folk dance geography, and the filter that keeps only them.
 *
 * The dance dialects are named and divided by rivers: the Danube (Danubian dialect), the Tisza
 * (Tisza dialect) and the Maros, Szamos, Küküllő and Olt (Transylvanian dialect), with smaller
 * rivers naming sub-regions such as Rábaköz, Bodrogköz or Maros–Küküllő. Every other river is
 * left off the map.
 */
import type { Feature, FC } from './geo';

type Pos = number[];

/** How one source line is recognised: by any of its names, or by an endpoint when it has none. */
export interface RiverMatch {
  /** Names the line may carry (Hungarian, local or English). */
  names?: string[];
  /** An endpoint of the line, for lines without a name (Natural Earth only: see pickRivers). */
  end?: Pos;
  /** Keep only the stretches inside these longitudes (for a line that runs on into another river). */
  lon?: [number, number];
}

export interface River {
  /** Hungarian name, shown on the map. */
  name: string;
  /** Name in the country it mostly flows through now (reference data: the map does not show it). */
  local?: string;
  /** Major rivers (the Danube and the Tisza) are drawn wider and keep their labels when zoomed out. */
  major?: boolean;
  match: RiverMatch[];
  /** Where to put labels: each one moves to the nearest point on the river. */
  labelAt: Pos[];
}

export const IMPORTANT_RIVERS: River[] = [
  // The two rivers that name the main dialects.
  {
    name: 'Duna',
    local: 'Danube',
    major: true,
    match: [{ names: ['Duna', 'Danube', 'Donau', 'Dunaj', 'Dunav', 'Dunărea'] }],
    labelAt: [
      [18.9, 46.6],
      [18.1, 47.75],
    ],
  },
  {
    name: 'Tisza',
    local: 'Tisa',
    major: true,
    match: [{ names: ['Tisza', 'Tisa'] }, { end: [24.26, 48.32] }],
    labelAt: [
      [20.2, 46.9],
      [22.0, 48.2],
    ],
  },
  // Transylvania: Maros–Küküllő, Mezőség, Szamos-mente, Kalotaszeg, Székelyföld.
  { name: 'Maros', local: 'Mureș', match: [{ names: ['Maros', 'Mures', 'Mureș'] }], labelAt: [[24.3, 46.6]] },
  {
    name: 'Küküllő',
    local: 'Târnava',
    match: [{ names: ['Küküllő', 'Nagy-Küküllő', 'Kis-Küküllő', 'Târnava'] }, { end: [25.33, 46.59] }],
    labelAt: [[24.5, 46.25]],
  },
  { name: 'Aranyos', local: 'Arieș', match: [{ names: ['Aranyos', 'Arieș'] }], labelAt: [[23.4, 46.5]] },
  // Natural Earth's "Someşul Cald" (Meleg-Szamos) line is really the Kis-Szamos and the Szamos down
  // to the Tisza, so it is matched by that exact spelling only; the real headwaters keep their names.
  { name: 'Szamos', local: 'Someș', match: [{ names: ['Szamos', 'Someș', 'Someşul Cald'] }], labelAt: [[23.2, 47.25]] },
  {
    name: 'Kis-Szamos',
    local: 'Someșul Mic',
    match: [{ names: ['Kis-Szamos', 'Someșul Mic'] }],
    labelAt: [[23.4, 46.85]],
  },
  {
    name: 'Nagy-Szamos',
    local: 'Someșul Mare',
    match: [{ names: ['Nagy-Szamos', 'Someșul Mare'] }],
    labelAt: [[24.4, 47.15]],
  },
  { name: 'Olt', local: 'Olt', match: [{ names: ['Olt'] }], labelAt: [[25.8, 46.0]] },
  // Moldavian Csángós live along the Szeret and the Tatros.
  { name: 'Szeret', local: 'Siret', match: [{ names: ['Szeret', 'Siret'] }], labelAt: [[26.9, 46.5]] },
  { name: 'Tatros', local: 'Trotuș', match: [{ names: ['Tatros', 'Trotuș'] }], labelAt: [[26.6, 46.3]] },
  // Where the Tisza and Transylvanian dialects meet: Bihar, the Körös region, Bánát.
  // Natural Earth's "Crisul Alb" line is the Fehér-Körös and then the Körös to the Tisza, so it is
  // matched by that spelling only; OpenStreetMap's Fehér-Körös keeps its own name.
  {
    name: 'Körös',
    local: 'Criș',
    match: [{ names: ['Körös', 'Hármas-Körös', 'Kettős-Körös', 'Crisul Alb'] }],
    labelAt: [[20.8, 46.85]],
  },
  {
    name: 'Fehér-Körös',
    local: 'Crișul Alb',
    match: [{ names: ['Fehér-Körös', 'Crișul Alb'] }],
    labelAt: [[22.0, 46.35]],
  },
  {
    name: 'Fekete-Körös',
    local: 'Crișul Negru',
    match: [{ names: ['Fekete-Körös', 'Crișul Negru'] }],
    labelAt: [[22.0, 46.6]],
  },
  {
    name: 'Sebes-Körös',
    local: 'Crișul Repede',
    match: [{ names: ['Sebes-Körös', 'Sebes Koros', 'Crișul Repede'] }],
    labelAt: [[22.3, 46.95]],
  },
  {
    name: 'Berettyó',
    local: 'Barcău',
    match: [{ names: ['Berettyó', 'Barcău'] }, { end: [22.79, 47.04] }],
    labelAt: [[21.8, 47.25]],
  },
  { name: 'Temes', local: 'Timiș', match: [{ names: ['Temes', 'Timiș', 'Timiş'] }], labelAt: [[21.5, 45.5]] },
  {
    name: 'Béga',
    local: 'Bega',
    match: [{ names: ['Béga', 'Bega'] }, { end: [21.65, 46.0] }],
    labelAt: [[21.4, 45.8]],
  },
  // Northern Hungary: Palóc lands, Borsod, Abaúj, Mátyusföld, Zoboralja.
  { name: 'Bodrog', match: [{ names: ['Bodrog'] }], labelAt: [[21.6, 48.25]] },
  { name: 'Sajó', local: 'Slaná', match: [{ names: ['Sajó', 'Slana', 'Slaná'] }], labelAt: [[20.7, 48.3]] },
  { name: 'Hernád', local: 'Hornád', match: [{ names: ['Hernád', 'Hornád'] }], labelAt: [[21.0, 48.4]] },
  { name: 'Zagyva', match: [{ names: ['Zagyva'] }], labelAt: [[19.9, 47.6]] },
  { name: 'Ipoly', local: 'Ipeľ', match: [{ names: ['Ipoly', 'Ipel', 'Ipeľ'] }], labelAt: [[19.2, 48.05]] },
  { name: 'Garam', local: 'Hron', match: [{ names: ['Garam', 'Hron'] }], labelAt: [[18.75, 48.05]] },
  { name: 'Vág', local: 'Váh', match: [{ names: ['Vág', 'Váh'] }], labelAt: [[17.9, 48.2]] },
  // Dunántúl: Rábaköz, Sárköz, Somogy, Ormánság, Drávaszög, Muravidék, Szlavónia.
  { name: 'Rába', local: 'Raab', match: [{ names: ['Rába', 'Raab'] }], labelAt: [[17.2, 47.55]] },
  { name: 'Sió', match: [{ names: ['Sió', 'Sio'] }], labelAt: [[18.5, 46.6]] },
  // Natural Earth's "Mur" line runs on down the Dráva to the Danube, so it is split at the confluence.
  {
    name: 'Dráva',
    local: 'Drava',
    match: [{ names: ['Dráva', 'Drava', 'Drau'] }, { names: ['Mur'], lon: [16.88, 99] }],
    labelAt: [[17.8, 45.85]],
  },
  {
    name: 'Mura',
    local: 'Mur',
    match: [{ names: ['Mura'] }, { names: ['Mur'], lon: [-99, 16.88] }],
    labelAt: [[16.4, 46.55]],
  },
  { name: 'Száva', local: 'Sava', match: [{ names: ['Száva', 'Sava'] }], labelAt: [[18.0, 45.1]] },
];

/** Endpoints closer than this (degrees) count as the same point. */
const END_TOLERANCE = 0.02;

type Lines = { type: 'LineString'; coordinates: Pos[] } | { type: 'MultiLineString'; coordinates: Pos[][] };
export interface RiverProps {
  name: string;
  local: string | null;
  major: boolean;
}

const parts = (g: Lines): Pos[][] => (g.type === 'LineString' ? [g.coordinates] : g.coordinates);
const near = (a: Pos, b: Pos, tol: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;

/** Every name the list matches on, for asking OpenStreetMap only for these rivers. */
export const riverNames = (rivers: River[] = IMPORTANT_RIVERS) => [
  ...new Set(rivers.flatMap((r) => r.match.flatMap((m) => m.names ?? []))),
];

const inLon = (p: Pos, [min, max]: [number, number]) => p[0] >= min && p[0] <= max;

/** Where segment a–b crosses longitude x. */
const crossAt = (a: Pos, b: Pos, x: number): Pos => [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])];

/**
 * Splits each part into the runs inside [min, max] longitude. A segment that crosses a bound is
 * cut at the crossing, so two rivers split at the same longitude still meet.
 */
function clipLon(lines: Pos[][], range: [number, number]): Pos[][] {
  const out: Pos[][] = [];
  for (const line of lines) {
    let run: Pos[] = [];
    line.forEach((p, i) => {
      const prev = line[i - 1];
      if (inLon(p, range)) {
        if (prev && !inLon(prev, range)) run.push(crossAt(prev, p, prev[0] < range[0] ? range[0] : range[1]));
        run.push(p);
      } else if (prev && inLon(prev, range)) {
        run.push(crossAt(prev, p, p[0] < range[0] ? range[0] : range[1]));
        if (run.length > 1) out.push(run);
        run = [];
      }
    });
    if (run.length > 1) out.push(run);
  }
  return out;
}

/** A rule matches on any of its names, or (for an unnamed line) on its endpoint. */
function matches(m: RiverMatch, names: (string | null)[], lines: Pos[][], endpoints: boolean): boolean {
  if (m.names && names.some((n) => n !== null && m.names!.includes(n))) return true;
  if (!m.end || !endpoints || names.some((n) => n !== null)) return false;
  return lines.some((l) => near(l[0], m.end!, END_TOLERANCE) || near(l[l.length - 1], m.end!, END_TOLERANCE));
}

/** The point on the lines nearest to p (a vertex: the lines are dense enough for a label). */
function nearestVertex(lines: Pos[][], p: Pos): Pos {
  let best = lines[0][0];
  let bestD = Infinity;
  for (const l of lines)
    for (const v of l) {
      const d = Math.hypot(v[0] - p[0], v[1] - p[1]);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
  return best;
}

/**
 * Keeps only the important rivers of `fc` (whose features carry `name` and `local`), each renamed
 * to its Hungarian name, and gives every one its label points on the line.
 * `endpoints` turns on the endpoint rules, which were chosen for Natural Earth's unnamed lines:
 * leave it off for OpenStreetMap, where many small unnamed streams end near those points.
 */
export function pickRivers(
  fc: FC<{ name: string | null; local: string | null }, Lines>,
  { rivers = IMPORTANT_RIVERS, endpoints = false }: { rivers?: River[]; endpoints?: boolean } = {},
): { lines: FC<RiverProps, Lines>; labels: FC<RiverProps, { type: 'Point'; coordinates: Pos }> } {
  const lines: Feature<RiverProps, Lines>[] = [];
  const labels: Feature<RiverProps, { type: 'Point'; coordinates: Pos }>[] = [];
  for (const river of rivers) {
    const props: RiverProps = { name: river.name, local: river.local ?? null, major: river.major ?? false };
    const kept: Pos[][] = [];
    for (const f of fc.features) {
      const ps = parts(f.geometry);
      const names = [f.properties.name, f.properties.local];
      const m = river.match.find((x) => matches(x, names, ps, endpoints));
      if (!m) continue;
      const clipped = m.lon ? clipLon(ps, m.lon) : ps;
      if (clipped.length) kept.push(...clipped);
    }
    if (!kept.length) continue;
    lines.push({ type: 'Feature', properties: props, geometry: { type: 'MultiLineString', coordinates: kept } });
    for (const at of river.labelAt) {
      labels.push({
        type: 'Feature',
        properties: props,
        geometry: { type: 'Point', coordinates: nearestVertex(kept, at) },
      });
    }
  }
  return {
    lines: { type: 'FeatureCollection', features: lines },
    labels: { type: 'FeatureCollection', features: labels },
  };
}
