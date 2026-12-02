/**
 * Region pattern tiles, rasterised here without a canvas so they are pure and testable. Each kind
 * is a coverage function over one repeating tile (units: CSS pixels); MapLibre draws the tile as a
 * `fill-pattern` over the region wash, so sub-regions differ by motif as well as by tone (which also
 * helps readers who cannot tell the tones apart).
 */
import type { Palette } from './themes';

export const PATTERN_KINDS = [
  'none',
  'hatch',
  'hatch-wide',
  'crosshatch',
  'stipple',
  'dots',
  'lattice',
  'stripes',
  'rosette',
] as const;
export type PatternKind = (typeof PATTERN_KINDS)[number];

/** Tiles are drawn at this many device pixels per CSS pixel, and registered with the same pixelRatio. */
const SCALE = 2;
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

const dotAt = (cx: number, cy: number, size: number) => (x: number, y: number) =>
  Math.hypot(wrap(x - cx + size / 2, size) - size / 2, wrap(y - cy + size / 2, size) - size / 2);

const KINDS: Record<Exclude<PatternKind, 'none'>, Kind> = {
  hatch: { size: 6, half: 0.45, dist: (x, y) => toLine(wrap(x + y, 6), 6) / SQRT2 },
  'hatch-wide': { size: 10, half: 0.45, dist: (x, y) => toLine(wrap(x - y, 10), 10) / SQRT2 },
  crosshatch: {
    size: 8,
    half: 0.4,
    dist: (x, y) => Math.min(toLine(wrap(x + y, 8), 8), toLine(wrap(x - y, 8), 8)) / SQRT2,
  },
  stipple: { size: 6, half: 0.7, dist: dotAt(3, 3, 6) },
  dots: { size: 10, half: 1.3, dist: dotAt(5, 5, 10) },
  lattice: {
    size: 12,
    half: 0.5,
    dist: (x, y) => Math.abs(Math.abs(wrap(x, 12) - 6) + Math.abs(wrap(y, 12) - 6) - 6) / SQRT2,
  },
  stripes: { size: 5, half: 0.5, dist: (x) => Math.abs(wrap(x, 5) - 2.5) },
  rosette: {
    size: 14,
    half: 0.95,
    dist: (x, y) =>
      Math.min(
        dotAt(7 - 2.2, 7, 14)(x, y),
        dotAt(7 + 2.2, 7, 14)(x, y),
        dotAt(7, 7 - 2.2, 14)(x, y),
        dotAt(7, 7 + 2.2, 14)(x, y),
        dotAt(7, 7, 14)(x, y) + 0.9,
      ),
  },
};

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export interface PatternImage {
  width: number;
  height: number;
  /** Premultiplied RGBA. */
  data: Uint8ClampedArray;
}

/** One tile of `kind` in `ink` (#rrggbb) at `opacity` (0–1), with anti-aliased edges. */
export function renderPattern(kind: PatternKind, ink: string, opacity: number): PatternImage {
  const spec = kind === 'none' ? null : KINDS[kind];
  const edge = spec?.size ?? 8;
  const px = edge * SCALE;
  const data = new Uint8ClampedArray(px * px * 4);
  if (!spec) return { width: px, height: px, data };
  const [r, g, b] = hex(ink);
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const d = spec.dist((i + 0.5) / SCALE, (j + 0.5) / SCALE);
      const a = Math.min(1, Math.max(0, 0.5 - (d - spec.half) * SCALE)) * opacity;
      const o = (j * px + i) * 4;
      data[o] = Math.round(r * a);
      data[o + 1] = Math.round(g * a);
      data[o + 2] = Math.round(b * a);
      data[o + 3] = Math.round(a * 255);
    }
  return { width: px, height: px, data };
}

/** Id of the pattern image for a region colour slot (used by the style's `fill-pattern`). */
export const patternId = (slot: number): string => `rg-${slot}`;

/**
 * The image MapLibre asked for by id (`styleimagemissing`), or null for an id that is not a region
 * pattern. The slot's main dialect picks the ink, its shade picks the motif.
 */
export function patternImage(id: string, palette: Palette): (PatternImage & { pixelRatio: number }) | null {
  const m = /^rg-(\d+)$/.exec(id);
  if (!m) return null;
  const slot = Number(m[1]);
  const perGroup = palette.patternKinds.length;
  const ink = palette.patternInks[Math.floor(slot / perGroup)];
  if (ink === undefined) return null;
  const kind = palette.patternKinds[slot % perGroup];
  return { ...renderPattern(kind, ink, palette.patternOpacity), pixelRatio: SCALE };
}
