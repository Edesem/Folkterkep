/**
 * Visual themes. A theme is two things that must agree: a palette for everything MapLibre draws
 * (this file) and a stylesheet for everything the DOM draws (`src/themes/<id>.css`, switched on by
 * `<html data-theme="<id>">`). The map is rebuilt from the palette when the page loads, so changing
 * theme reloads the page.
 *
 * `classic` is the original charcoal look, kept only so it can be compared with the two new
 * directions: `archive` (Fieldwork archive: aged paper and survey inks) and `kekfesto` (indigo
 * blue-dye print). Remove the losers, and `classic`, once one direction is chosen.
 */
import type { PatternKind } from './patterns';

export const THEME_IDS = ['archive', 'kekfesto', 'classic'] as const;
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
  /** Pattern drawn on each shade, so sub-regions differ by more than lightness. */
  patternKinds: readonly PatternKind[];
  patternOpacity: number;
}

const classic: Palette = {
  id: 'classic',
  background: '#232527',
  land: '#2a2c2f',
  border: '#c9ccd1',
  borderCasing: '#141516',
  borderDash: null,
  borderScale: 1,
  river: '#3d7bb0',
  lake: '#2f6894',
  historic: '#eb4d4a',
  outsideDim: { color: '#0c0d0e', opacity: 0.42 },
  village: '#ff2e3b',
  villageStroke: '#f2ede4',
  villageActive: '#ffd27a',
  villageActiveStroke: '#141516',
  shades: [
    ['#2b74d6', '#4d97f0', '#7db6f7', '#b0d3fb'],
    ['#2f9a3c', '#46b855', '#7dd087', '#b4e6b9'],
    ['#7650d4', '#9670ec', '#b597f4', '#d5c4fa'],
  ],
  fillOpacity: [0.34, 0.2],
  patternInks: ['#2b74d6', '#2f9a3c', '#7650d4'],
  patternKinds: ['none', 'none', 'none', 'none'],
  patternOpacity: 0,
};

/**
 * Fieldwork archive. Survey-sheet inks on aged paper: teal, ochre and plum washes (never red or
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
  fillOpacity: [0.5, 0.34],
  patternInks: ['#1e4f48', '#6e5008', '#4b2446'],
  patternKinds: ['crosshatch', 'hatch', 'hatch-wide', 'stipple'],
  patternOpacity: 0.55,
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
    ['#3f78d0', '#5f95e6', '#8fb4f0', '#c3d8fa'],
    ['#d4a02c', '#eab93c', '#f3d073', '#f9e6aa'],
    ['#b04e6e', '#cb6a87', '#de93a9', '#efbfcc'],
  ],
  fillOpacity: [0.46, 0.32],
  patternInks: ['#dbe7ff', '#fff4d2', '#ffe3ea'],
  patternKinds: ['dotstar', 'quatrefoil', 'leaf', 'flower'],
  patternOpacity: 0.8,
};

export const PALETTES: Record<ThemeId, Palette> = { archive, kekfesto, classic };

/** Theme from the URL's `?theme=`, else the saved choice, else the default. */
export function detectTheme(param: string | null, saved: string | null): ThemeId {
  if (isThemeId(param)) return param;
  if (isThemeId(saved)) return saved;
  return DEFAULT_THEME;
}

let current: ThemeId = DEFAULT_THEME;
export const getTheme = (): ThemeId => current;
export const setTheme = (id: ThemeId): void => {
  current = id;
};
export const getPalette = (): Palette => PALETTES[current];
