import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import { patternId } from './patterns';
import { getPalette, SHADES_PER_GROUP, type Palette } from './themes';

/** Shade that is each main dialect's own colour, for its region, the legend and the filter list. */
export const GROUP_SHADE = 1;
export { SHADES_PER_GROUP };
/** Region colours of the active theme, by slot: main dialect × SHADES_PER_GROUP + shade. */
export const dialectColors = (palette: Palette = getPalette()): string[] => palette.shades.flat();
export const groupColor = (groupIndex: number, palette: Palette = getPalette()): string =>
  palette.shades[groupIndex][GROUP_SHADE];
/**
 * Shade pairs too alike side by side; touching sub-regions of one main dialect avoid these
 * wherever the map allows (see scripts/lib/regions.ts).
 */
export const SHADE_CONFUSABLE: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
];

/** Map layers that draw the dance dialect regions (hidden together by the regions toggle). */
export const REGION_LAYERS = ['dialect-fill', 'dialect-pattern', 'dialect-outline'] as const;
/** Map layers that draw the 1914 kingdom (hidden together by the 1914 toggle). */
export const HISTORIC_LAYERS = ['historic-outside', 'historic-croatia', 'historic-casing', 'historic-border'] as const;

/** Legend key for the dialect regions: equal bands of the three main dialects' colours. */
export function regionsKey(palette: Palette = getPalette()): string {
  const colors = palette.shades.map((_, i) => groupColor(i, palette));
  const stops = colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/** A data-driven paint value that picks one of `values` by the region's palette slot. */
const bySlot = (values: readonly string[], fallback: string): ExpressionSpecification =>
  ['match', ['get', 'color'], ...values.flatMap((c, i) => [i, c]), fallback] as unknown as ExpressionSpecification;

export function buildStyle(dataPath: string, p: Palette = getPalette()): StyleSpecification {
  const slots = dialectColors(p);
  const inks = slots.map((_, i) => p.patternInks[Math.floor(i / SHADES_PER_GROUP)]);
  const dialectColor = bySlot(slots, '#777777');
  return {
    version: 8,
    sources: {
      countries: { type: 'geojson', data: `${dataPath}countries.geojson` },
      // Filled by the app from the copy it loads for the region labels, so the file is fetched once.
      dialects: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      historic: { type: 'geojson', data: `${dataPath}historic.geojson` },
      rivers: { type: 'geojson', data: `${dataPath}rivers.geojson` },
      lakes: { type: 'geojson', data: `${dataPath}lakes.geojson` },
      borders: { type: 'geojson', data: `${dataPath}borders.geojson` },
      // Keyed by village id, so highlights stay on the right village while new data is applied.
      villages: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': p.background } },
      { id: 'countries', type: 'fill', source: 'countries', paint: { 'fill-color': p.land } },
      {
        id: 'dialect-fill',
        type: 'fill',
        source: 'dialects',
        paint: {
          'fill-color': dialectColor,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, p.fillOpacity[0], 10, p.fillOpacity[1]],
        },
      },
      // The motif of each sub-region, over its wash. Tiles are built on demand (see patterns.ts).
      {
        id: 'dialect-pattern',
        type: 'fill',
        source: 'dialects',
        paint: {
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], ...p.patternRamp.flat()],
          'fill-pattern': [
            'match',
            ['get', 'color'],
            ...slots.flatMap((_, i) => [i, patternId(i)]),
            patternId(0),
          ] as unknown as ExpressionSpecification,
        },
      },
      {
        id: 'historic-outside',
        type: 'fill',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'outside'],
        paint: { 'fill-color': p.outsideDim.color, 'fill-opacity': p.outsideDim.opacity },
      },
      // Lakes sit above the dialect fills and the dimmed outside, so the Balaton stays clearly water.
      {
        id: 'lakes',
        type: 'fill',
        source: 'lakes',
        paint: { 'fill-color': p.lake, 'fill-outline-color': p.river },
      },
      {
        id: 'rivers',
        type: 'line',
        source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.river,
          // Only the rivers that matter for dance geography are drawn; the Danube and the Tisza widest.
          'line-width': [
            'interpolate',
            ['exponential', 1.6],
            ['zoom'],
            5,
            ['case', ['==', ['get', 'major'], true], 1.6, 0.8],
            8,
            ['case', ['==', ['get', 'major'], true], 2.6, 1.4],
            11,
            ['case', ['==', ['get', 'major'], true], 4.5, 2.6],
          ],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'dialect-outline',
        type: 'line',
        source: 'dialects',
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': bySlot(inks, '#777777'),
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, p.outlineScale, 10, 2 * p.outlineScale],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'borders-casing',
        type: 'line',
        source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.borderCasing,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            5 * p.borderScale,
            8,
            6.5 * p.borderScale,
            11,
            8.5 * p.borderScale,
          ],
          'line-opacity': 0.75,
        },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.border,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            2.5 * p.borderScale,
            8,
            3.5 * p.borderScale,
            11,
            5 * p.borderScale,
          ],
          ...(p.borderDash ? { 'line-dasharray': p.borderDash } : {}),
        },
      },
      {
        id: 'historic-croatia',
        type: 'line',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'croatia-slavonia'],
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': p.historic,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.2, 10, 2.2],
          'line-dasharray': [2, 2],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'historic-casing',
        type: 'line',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'kingdom'],
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': p.borderCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 5.5, 10, 8],
          'line-opacity': 0.6,
        },
      },
      {
        id: 'historic-border',
        type: 'line',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'kingdom'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': p.historic, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.8, 10, 4.5] },
      },
      {
        id: 'villages',
        type: 'circle',
        source: 'villages',
        paint: {
          'circle-color': ['case', ['boolean', ['feature-state', 'active'], false], p.villageActive, p.village],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            ['interpolate', ['linear'], ['get', 'dances'], 1, 2.5, 40, 5, 150, 7],
            10,
            ['interpolate', ['linear'], ['get', 'dances'], 1, 6, 40, 10, 150, 14],
          ],
          'circle-stroke-color': [
            'case',
            ['boolean', ['feature-state', 'active'], false],
            p.villageActiveStroke,
            p.villageStroke,
          ],
          'circle-stroke-width': 1.2,
        },
      },
    ],
  };
}
