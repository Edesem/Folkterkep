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
 * Dialect region colours: one hue per main dialect, in DIALECT_GROUPS order (Danubian blue,
 * Tisza green, Transylvanian purple), each in four shades from dark to light for its sub-regions.
 * No red: that is the 1914 border's and the village dots' colour.
 */
export const DIALECT_SHADES = [
  ['#2b74d6', '#4d97f0', '#7db6f7', '#b0d3fb'],
  ['#2f9a3c', '#46b855', '#7dd087', '#b4e6b9'],
  ['#7650d4', '#9670ec', '#b597f4', '#d5c4fa'],
] as const;
export const SHADES_PER_GROUP = 4;
/** Region colour slots: group index × SHADES_PER_GROUP + shade. */
export const DIALECT_COLORS: readonly string[] = DIALECT_SHADES.flat();
/** Shade that is each main dialect's own colour, for its region, the legend and the filter list. */
export const GROUP_SHADE = 1;
export const groupColor = (groupIndex: number): string => DIALECT_SHADES[groupIndex][GROUP_SHADE];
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
export const REGION_LAYERS = ['dialect-fill', 'dialect-outline'] as const;
/** Map layers that draw the 1914 kingdom (hidden together by the 1914 toggle). */
export const HISTORIC_LAYERS = ['historic-outside', 'historic-croatia', 'historic-casing', 'historic-border'] as const;

/** Legend key for the dialect regions: equal bands of the three main dialects' colours. */
export function regionsKey(): string {
  const colors = DIALECT_SHADES.map((_, i) => groupColor(i));
  const stops = colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

const dialectColor: ExpressionSpecification = [
  'match',
  ['get', 'color'],
  ...DIALECT_COLORS.flatMap((c, i) => [i, c]),
  '#777777',
] as unknown as ExpressionSpecification;

export function buildStyle(dataPath: string): StyleSpecification {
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
      { id: 'background', type: 'background', paint: { 'background-color': CHARCOAL } },
      { id: 'countries', type: 'fill', source: 'countries', paint: { 'fill-color': COLORS.land } },
      {
        id: 'dialect-fill',
        type: 'fill',
        source: 'dialects',
        paint: { 'fill-color': dialectColor, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.34, 10, 0.2] },
      },
      {
        id: 'historic-outside',
        type: 'fill',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'outside'],
        paint: { 'fill-color': OUTSIDE_DIM.color, 'fill-opacity': OUTSIDE_DIM.opacity },
      },
      // Lakes sit above the dialect fills and the dimmed outside, so the Balaton stays clearly water.
      {
        id: 'lakes',
        type: 'fill',
        source: 'lakes',
        paint: { 'fill-color': COLORS.lake, 'fill-outline-color': COLORS.river },
      },
      {
        id: 'rivers',
        type: 'line',
        source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': COLORS.river,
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
          'line-color': dialectColor,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'borders-casing',
        type: 'line',
        source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': COLORS.borderCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 5, 8, 6.5, 11, 8.5],
          'line-opacity': 0.75,
        },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': COLORS.border,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 8, 3.5, 11, 5],
        },
      },
      {
        id: 'historic-croatia',
        type: 'line',
        source: 'historic',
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
        id: 'historic-casing',
        type: 'line',
        source: 'historic',
        filter: ['==', ['get', 'kind'], 'kingdom'],
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': COLORS.borderCasing,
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
        paint: { 'line-color': HISTORIC_COLOR, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.8, 10, 4.5] },
      },
      {
        id: 'villages',
        type: 'circle',
        source: 'villages',
        paint: {
          'circle-color': [
            'case',
            ['boolean', ['feature-state', 'active'], false],
            COLORS.villageActive,
            COLORS.village,
          ],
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
            COLORS.villageActiveStroke,
            COLORS.villageStroke,
          ],
          'circle-stroke-width': 1.2,
        },
      },
    ],
  };
}
