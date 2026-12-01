import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

/** Palette: charcoal ground, muted slate water, light borders and red village dots. */
export const CHARCOAL = '#232527';
export const COLORS = {
  land: '#2a2c2f',
  border: '#c9ccd1',
  borderCasing: '#141516',
  river: '#3d7bb0',
  lake: '#2f6894',
  /**
   * Villages: a brighter red than the 1914 border, ringed in cream. The ring keeps them apart
   * from the border line and from the orange and magenta regions they sit on (see style.test.ts).
   */
  village: '#ff2e3b',
  villageStroke: '#f2ede4',
  villageActive: '#ffd27a',
  /** The selected village's gold fill needs a dark ring: on cream it would blur into one blob. */
  villageActiveStroke: '#141516',
};

/**
 * The pre-1918 Kingdom of Hungary border: the red left out of the dialect palette, so it never
 * competes with a region, and it echoes the Hungarian tricolour.
 */
export const HISTORIC_COLOR = '#eb4d4a';
/** Land outside the 1914 kingdom is dimmed with this colour at this opacity. */
export const OUTSIDE_DIM = { color: '#0c0d0e', opacity: 0.42 } as const;

/**
 * Dialect region colours: the dark-mode categorical hues of the data-viz reference palette,
 * without its red (too close to orange, magenta and green side by side). Validated with
 * validate_palette.js against the land colour: lightness, chroma and 3:1 contrast all pass.
 */
export const DIALECT_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'] as const;
export const DIALECT_PALETTE_SIZE = DIALECT_COLORS.length;
/**
 * Slot pairs that fail colour-vision (protan/deutan) or normal-vision separation when compared
 * pairwise; touching regions avoid these pairs wherever the map allows (see scripts/lib/regions.ts).
 */
export const DIALECT_CONFUSABLE: [number, number][] = [[0, 6], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 5]];

/** Map layers that draw the dance dialect regions (hidden together by the regions toggle). */
export const REGION_LAYERS = ['dialect-fill', 'dialect-outline'] as const;

/** Legend key for the dialect regions: equal bands of the first three palette colours. */
export function regionsKey(): string {
  const colors = DIALECT_COLORS.slice(0, 3);
  const stops = colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

const dialectColor: ExpressionSpecification = [
  'match', ['get', 'color'],
  ...DIALECT_COLORS.flatMap((c, i) => [i, c]),
  '#777777',
] as unknown as ExpressionSpecification;

export function buildStyle(dataPath: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      countries: { type: 'geojson', data: `${dataPath}countries.geojson` },
      dialects: { type: 'geojson', data: `${dataPath}dialects.geojson` },
      historic: { type: 'geojson', data: `${dataPath}historic.geojson` },
      rivers: { type: 'geojson', data: `${dataPath}rivers.geojson` },
      lakes: { type: 'geojson', data: `${dataPath}lakes.geojson` },
      borders: { type: 'geojson', data: `${dataPath}borders.geojson` },
      // Keyed by village id, so highlights stay on the right village while new data is applied.
      villages: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': CHARCOAL } },
      { id: 'countries', type: 'fill', source: 'countries', paint: { 'fill-color': COLORS.land } },
      {
        id: 'dialect-fill', type: 'fill', source: 'dialects',
        paint: { 'fill-color': dialectColor, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.34, 10, 0.2] },
      },
      {
        id: 'historic-outside', type: 'fill', source: 'historic',
        filter: ['==', ['get', 'kind'], 'outside'],
        paint: { 'fill-color': OUTSIDE_DIM.color, 'fill-opacity': OUTSIDE_DIM.opacity },
      },
      // Lakes sit above the dialect fills and the dimmed outside, so the Balaton stays clearly water.
      {
        id: 'lakes', type: 'fill', source: 'lakes',
        paint: { 'fill-color': COLORS.lake, 'fill-outline-color': COLORS.river },
      },
      {
        id: 'rivers', type: 'line', source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': COLORS.river,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 5, 0.5, 8, 1.2, 11, 2.6],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'dialect-outline', type: 'line', source: 'dialects',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': dialectColor, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2], 'line-opacity': 0.85 },
      },
      {
        id: 'borders-casing', type: 'line', source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': COLORS.borderCasing, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 5, 8, 6.5, 11, 8.5], 'line-opacity': 0.75 },
      },
      {
        id: 'borders', type: 'line', source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': COLORS.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 8, 3.5, 11, 5] },
      },
      {
        id: 'historic-croatia', type: 'line', source: 'historic',
        filter: ['==', ['get', 'kind'], 'croatia-slavonia'],
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': HISTORIC_COLOR,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.2, 10, 2.2],
          'line-dasharray': [2, 2],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'historic-casing', type: 'line', source: 'historic',
        filter: ['==', ['get', 'kind'], 'kingdom'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': COLORS.borderCasing, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 5.5, 10, 8], 'line-opacity': 0.6 },
      },
      {
        id: 'historic-border', type: 'line', source: 'historic',
        filter: ['==', ['get', 'kind'], 'kingdom'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': HISTORIC_COLOR, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.8, 10, 4.5] },
      },
      {
        id: 'villages', type: 'circle', source: 'villages',
        paint: {
          'circle-color': ['case', ['boolean', ['feature-state', 'active'], false], COLORS.villageActive, COLORS.village],
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            5, ['interpolate', ['linear'], ['get', 'dances'], 1, 2.5, 40, 5, 150, 7],
            10, ['interpolate', ['linear'], ['get', 'dances'], 1, 6, 40, 10, 150, 14],
          ],
          'circle-stroke-color': ['case', ['boolean', ['feature-state', 'active'], false], COLORS.villageActiveStroke, COLORS.villageStroke],
          'circle-stroke-width': 1.2,
        },
      },
    ],
  };
}
