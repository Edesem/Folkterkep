/**
 * Visual themes. A theme is two things that must agree: a palette for everything MapLibre draws
 * (this file) and a stylesheet for everything the DOM draws (`src/themes/<id>.css`, switched on by
 * `<html data-theme="<id>">`). The map is rebuilt from the palette when the page loads, so changing
 * theme reloads the page.
 *
 * The two directions are `archive` (Archive: aged paper and survey inks) and `kekfesto` (indigo
 * blue-dye print).
 */
import type { PatternKind } from './patterns';

/** Sub-region shades per main dialect (shared by the map style, the region data pipeline and the pattern tiles). */
export const SHADES_PER_GROUP = 4;

export const THEME_IDS = ['archive', 'kekfesto'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = 'archive';
export const isThemeId = (s: unknown): s is ThemeId => THEME_IDS.includes(s as ThemeId);

/** Everything MapLibre paints. Region colours are indexed by palette slot: main dialect × 4 + shade. */
export interface Palette {
  id: ThemeId;
  /** Beyond the countries (sea, and land outside the data). */
  background: string;
  land: string;
  /** Present-day borders, with a casing that separates them from busy fills. */
  border: string;
  borderCasing: string;
  /** Dash pattern of present-day borders, or null for a solid line. */
  borderDash: number[] | null;
  /** Multiplies the present-day border's width (1 = the original weight). */
  borderScale: number;
  river: string;
  lake: string;
  /** The 1914 Kingdom of Hungary's border, and the dimming of the land outside it. */
  historic: string;
  outsideDim: { color: string; opacity: number };
  village: string;
  villageStroke: string;
  villageActive: string;
  villageActiveStroke: string;
  /** Three main dialects × four shades, dark to light. */
  shades: readonly (readonly string[])[];
  /** Region wash opacity when zoomed out (zoom 5) and in (zoom 10). */
  fillOpacity: readonly [number, number];
  /** Colour of each main dialect's region outline and of its pattern ink. */
  patternInks: readonly string[];
  /** How much wider than the base weight (1px at zoom 5, 2px at zoom 10) region outlines are drawn. */
  outlineScale: number;
  /** Pattern drawn on each shade, so sub-regions differ by more than lightness. */
  patternKinds: readonly PatternKind[];
  patternOpacity: number;
  /** How much larger than its design size a pattern motif is drawn (1 = as designed). */
  motifScale: number;
  /**
   * How the pattern layer's opacity follows zoom, as [zoom, opacity] stops (opacity 0–1, times the
   * tile's own `patternOpacity`): nothing zoomed out, where regions are small and tiles would be cut
   * off, then steadily stronger as you zoom in.
   */
  patternRamp: readonly (readonly [number, number])[];
}

/**
 * Archive. Survey-sheet inks on aged paper: teal, ochre and plum washes (never red or
 * green: the 1914 border is the only carmine line), sepia dash-dot borders, hollow survey-station
 * dots. Region sub-shades are told apart by hatching as well as by tone.
 */
const archive: Palette = {
  id: 'archive',
  background: '#d3cfba',
  land: '#ece3ca',
  border: '#5a4c3a',
  borderCasing: '#ece3ca',
  borderDash: [5, 1.6, 1.2, 1.6],
  borderScale: 0.5,
  river: '#3b6a8c',
  lake: '#a9c3cb',
  historic: '#c24a32',
  outsideDim: { color: '#8a7b5e', opacity: 0.3 },
  village: '#fbf6e6',
  villageStroke: '#1d140d',
  villageActive: '#1d140d',
  villageActiveStroke: '#fbf6e6',
  shades: [
    ['#2c6a61', '#438a7e', '#6fae9f', '#a3cfc2'],
    ['#936d10', '#b48b22', '#d0ab4a', '#e4cc88'],
    ['#683862', '#865380', '#a37a9d', '#c5a6bf'],
  ],
  fillOpacity: [0.4, 0.28],
  patternInks: ['#1e4f48', '#6e5008', '#4b2446'],
  outlineScale: 1,
  patternKinds: ['crosshatch', 'hatch', 'hatch-wide', 'stipple'],
  patternOpacity: 0.5,
  motifScale: 1,
  patternRamp: [
    [5.5, 0],
    [7.5, 0.7],
    [9.5, 1],
  ],
};

/**
 * Kékfestő. Deep indigo ground, with the pale-blue and undyed-linen of the resist print. The three
 * main dialects are ice blue, straw and madder rose; sub-shades carry printed motifs (dot-star,
 * four-petal cross, dotted leaf, six-petal flower). Saffron villages, a cream 1914 selvedge.
 */
const kekfesto: Palette = {
  id: 'kekfesto',
  background: '#0a1230',
  land: '#16285c',
  border: '#9fb4e2',
  borderCasing: '#0a1230',
  borderDash: [3, 2.4],
  borderScale: 0.45,
  river: '#6f9be0',
  lake: '#27489a',
  historic: '#efe5c8',
  outsideDim: { color: '#060b22', opacity: 0.5 },
  village: '#f2b63f',
  villageStroke: '#0a1230',
  villageActive: '#ffffff',
  villageActiveStroke: '#0a1230',
  shades: [
    // Violet, not blue: a blue region melted into the indigo ground.
    ['#8f6fd8', '#a88ce6', '#c4b0f2', '#ded2fa'],
    // Green, not saffron: the village dots are saffron, and a saffron region read as a village.
    ['#2f9e86', '#43b89c', '#7fd2bb', '#bfe9dc'],
    ['#b04e6e', '#cb6a87', '#de93a9', '#efbfcc'],
  ],
  fillOpacity: [0.36, 0.26],
  patternInks: ['#ece4ff', '#dcfff4', '#ffe3ea'],
  outlineScale: 1.6,
  patternKinds: ['dotstar', 'quatrefoil', 'leaf', 'flower'],
  patternOpacity: 0.7,
  motifScale: 1.2,
  patternRamp: [
    [6.2, 0],
    [8, 0.7],
    [10, 1],
  ],
};

export const PALETTES: Record<ThemeId, Palette> = { archive, kekfesto };

/** Theme from the URL's `?theme=`, else the saved choice, else the default. */
export function detectTheme(param: string | null, saved: string | null): ThemeId {
  if (isThemeId(param)) return param;
  if (isThemeId(saved)) return saved;
  return DEFAULT_THEME;
}

let current: ThemeId = DEFAULT_THEME;
export const setTheme = (id: ThemeId): void => {
  current = id;
};
export const getPalette = (): Palette => PALETTES[current];
