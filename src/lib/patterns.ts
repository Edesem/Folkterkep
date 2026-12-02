/**
 * Region pattern tiles, rasterised here without a canvas so they are pure and testable. Each kind
 * is a coverage function over one repeating tile (units: CSS pixels); MapLibre draws the tile as a
 * `fill-pattern` over the region wash, so sub-regions differ by motif as well as by tone (which also
 * helps readers who cannot tell the tones apart).
 */
import { SHADES_PER_GROUP, type Palette } from './themes';

export const PATTERN_KINDS = [
  'none',
  // Survey-sheet hatching (Archive).
  'hatch',
  'hatch-wide',
  'crosshatch',
  'stipple',
  // Motifs of the indigo resist print (Kékfestő): a star of dots, a cross of four small ovals,
  // a dotted leaf and a six-petal flower.
  'dotstar',
  'quatrefoil',
  'leaf',
  'flower',
] as const;
export type PatternKind = (typeof PATTERN_KINDS)[number];

const SQRT2 = Math.SQRT2;

/** Position inside the tile, wrapped to [0, size). */
const wrap = (v: number, size: number) => ((v % size) + size) % size;
/** Distance from a periodic position to the nearest multiple of its period. */
const toLine = (m: number, period: number) => Math.min(m, period - m);

interface Kind {
  /** Tile edge in CSS pixels. */
  size: number;
  /** Distance (CSS px) of a point to the nearest mark, and the mark's half width. */
  dist: (x: number, y: number) => number;
  half: number;
}

/** A mark inside a tile: an oval of half axes rx, ry, turned by `turn` radians, centred at x, y. */
interface Mark {
  x: number;
  y: number;
  rx: number;
  ry?: number;
  turn?: number;
}

/** Distance (px) from a point to the edge of the nearest mark, negative inside; the tile repeats. */
function markDist(marks: readonly Mark[], size: number) {
  return (px: number, py: number): number => {
    let best = Infinity;
    for (const m of marks) {
      const dx = wrap(px - m.x + size / 2, size) - size / 2;
      const dy = wrap(py - m.y + size / 2, size) - size / 2;
      const c = Math.cos(m.turn ?? 0);
      const s = Math.sin(m.turn ?? 0);
      const u = dx * c + dy * s;
      const v = -dx * s + dy * c;
      const ry = m.ry ?? m.rx;
      // Distance to an ellipse, good enough for marks this small.
      const d = (Math.hypot(u / m.rx, v / ry) - 1) * Math.min(m.rx, ry);
      if (d < best) best = d;
    }
    return best;
  };
}
const dots = (pts: [number, number][], r: number): Mark[] => pts.map(([x, y]) => ({ x, y, rx: r }));

/** Four small ovals round a point: the cross of the diamond-lattice print. */
const cross = (cx: number, cy: number): Mark[] => [
  { x: cx, y: cy - 2.7, rx: 0.9, ry: 1.5 },
  { x: cx, y: cy + 2.7, rx: 0.9, ry: 1.5 },
  { x: cx - 2.7, y: cy, rx: 1.5, ry: 0.9 },
  { x: cx + 2.7, y: cy, rx: 1.5, ry: 0.9 },
];
/** A star of dots: arms along the axes and the diagonals, one dot at its heart. */
const star = (cx: number, cy: number): [number, number][] => [
  [cx, cy],
  ...[1.9, 3.7].flatMap((d): [number, number][] => [
    [cx + d, cy],
    [cx - d, cy],
    [cx, cy + d],
    [cx, cy - d],
  ]),
  [cx + 1.9, cy + 1.9],
  [cx - 1.9, cy + 1.9],
  [cx + 1.9, cy - 1.9],
  [cx - 1.9, cy - 1.9],
];
/** A leaf drawn as rows of dots inside a lens, turned to `turn`. */
function leaf(cx: number, cy: number, turn: number): Mark[] {
  const out: Mark[] = [];
  for (let u = -5; u <= 5; u += 2.2)
    for (let v = -2.5; v <= 2.5; v += 2.1) {
      if ((u / 6) ** 2 + (v / 3) ** 2 > 1) continue;
      out.push({
        x: cx + u * Math.cos(turn) - v * Math.sin(turn),
        y: cy + u * Math.sin(turn) + v * Math.cos(turn),
        rx: 0.7,
      });
    }
  return out;
}
/** Six teardrop petals round a dot. */
const flower = (cx: number, cy: number): Mark[] => [
  { x: cx, y: cy, rx: 0.9 },
  ...[0, 1, 2, 3, 4, 5].map((k): Mark => {
    const a = (k * Math.PI) / 3 + 0.3;
    return { x: cx + Math.cos(a) * 4, y: cy + Math.sin(a) * 4, rx: 2.4, ry: 1.2, turn: a };
  }),
];

const KINDS: Record<Exclude<PatternKind, 'none'>, Kind> = {
  hatch: { size: 6, half: 0.45, dist: (x, y) => toLine(wrap(x + y, 6), 6) / SQRT2 },
  'hatch-wide': { size: 10, half: 0.45, dist: (x, y) => toLine(wrap(x - y, 10), 10) / SQRT2 },
  crosshatch: {
    size: 8,
    half: 0.4,
    dist: (x, y) => Math.min(toLine(wrap(x + y, 8), 8), toLine(wrap(x - y, 8), 8)) / SQRT2,
  },
  stipple: { size: 6, half: 0.7, dist: markDist(dots([[3, 3]], 1), 6) },
  dotstar: { size: 18, half: 0, dist: markDist([...dots(star(9, 9), 0.6), { x: 0, y: 0, rx: 1 }], 18) },
  quatrefoil: { size: 14, half: 0, dist: markDist([...cross(7, 7), ...cross(0, 0)], 14) },
  leaf: { size: 24, half: 0, dist: markDist([...leaf(6, 6, Math.PI / 4), ...leaf(18, 18, (-3 * Math.PI) / 4)], 24) },
  flower: { size: 26, half: 0, dist: markDist([...flower(13, 13), { x: 0, y: 0, rx: 1 }], 26) },
};

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export interface PatternImage {
  width: number;
  height: number;
  /** Premultiplied RGBA. */
  data: Uint8ClampedArray;
}

/**
 * One tile of `kind` in `ink` (#rrggbb) at `opacity` (0–1), with anti-aliased edges.
 *
 * `ratio` is device pixels per CSS pixel: draw at the screen's own density and register the image
 * at that pixelRatio, so MapLibre never resamples (resampling is what makes a small motif look
 * like a blurry picture). `motifScale` enlarges the motif itself; the tile is rounded to a whole
 * number of device pixels and the motif stretched by that rounding, so the tile still repeats.
 */
export function renderPattern(
  kind: PatternKind,
  ink: string,
  opacity: number,
  ratio = 2,
  motifScale = 1,
): PatternImage {
  const spec = kind === 'none' ? null : KINDS[kind];
  const design = spec?.size ?? 8;
  const px = Math.max(1, Math.round(design * motifScale * ratio));
  const data = new Uint8ClampedArray(px * px * 4);
  if (!spec) return { width: px, height: px, data };
  // Device pixels per design unit, after rounding the tile to whole pixels.
  const k = px / design;
  const [r, g, b] = hex(ink);
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const d = spec.dist((i + 0.5) / k, (j + 0.5) / k);
      const a = Math.min(1, Math.max(0, 0.5 - (d - spec.half) * k)) * opacity;
      const o = (j * px + i) * 4;
      data[o] = Math.round(r * a);
      data[o + 1] = Math.round(g * a);
      data[o + 2] = Math.round(b * a);
      data[o + 3] = Math.round(a * 255);
    }
  return { width: px, height: px, data };
}

/** Device pixel ratio to draw tiles at: the screen's own, but at least 2 (fine marks) and at most 3 (tile size). */
export const patternRatio = (devicePixelRatio: number): number => Math.min(3, Math.max(2, Math.ceil(devicePixelRatio)));

/** Id of the pattern image for a region colour slot (used by the style's `fill-pattern`). */
export const patternId = (slot: number): string => `rg-${slot}`;

/**
 * The image MapLibre asked for by id (`styleimagemissing`), or null for an id that is not a region
 * pattern. The slot's main dialect picks the ink, its shade picks the motif. `ratio` is the screen's
 * device pixel ratio (see renderPattern).
 */
export function patternImage(
  id: string,
  palette: Palette,
  ratio: number,
): (PatternImage & { pixelRatio: number }) | null {
  const m = /^rg-(\d+)$/.exec(id);
  if (!m) return null;
  const slot = Number(m[1]);
  const ink = palette.patternInks[Math.floor(slot / SHADES_PER_GROUP)];
  if (ink === undefined) return null;
  const kind = palette.patternKinds[slot % SHADES_PER_GROUP];
  return { ...renderPattern(kind, ink, palette.patternOpacity, ratio, palette.motifScale), pixelRatio: ratio };
}
