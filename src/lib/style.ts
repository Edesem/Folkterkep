import type { StyleSpecification } from 'maplibre-gl';

/** Palette: charcoal ground, muted slate water and borders, a warm folk-red accent for villages. */
export const CHARCOAL = '#232527';
export const COLORS = {
  land: '#2a2c2f',
  landOutside: '#1d1f21',
  border: '#6b7078',
  river: '#4a6f8c',
  village: '#e2574c',
  villageStroke: '#1a1a1a',
  villageActive: '#ffd27a',
};

export function buildStyle(dataPath: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      countries: { type: 'geojson', data: `${dataPath}countries.geojson` },
      rivers: { type: 'geojson', data: `${dataPath}rivers.geojson` },
      borders: { type: 'geojson', data: `${dataPath}borders.geojson` },
      villages: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': CHARCOAL } },
      { id: 'countries', type: 'fill', source: 'countries', paint: { 'fill-color': COLORS.land } },
      {
        id: 'rivers', type: 'line', source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': COLORS.river,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 5, 0.6, 8, 1.4, 11, 3],
          'line-opacity': 0.9,
        },
      },
      {
        id: 'borders', type: 'line', source: 'borders',
        paint: {
          'line-color': COLORS.border,
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10, 1.6],
          'line-dasharray': [3, 2],
        },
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
          'circle-stroke-color': COLORS.villageStroke,
          'circle-stroke-width': 1,
          'circle-opacity': 0.92,
        },
      },
    ],
  };
}
