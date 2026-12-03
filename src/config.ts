/** [[west, south], [east, north]] in degrees. */
export type Bounds = [[number, number], [number, number]];

/**
 * The former Kingdom of Hungary (Nagy Magyarország, incl. Croatia-Slavonia) with a margin
 * wide enough to include the Bukovina Székely and Moldavian Csángó villages just beyond it.
 * The map cannot be panned outside these bounds.
 */
export const MAP_BOUNDS: Bounds = [
  [13.9, 43.9],
  [27.4, 49.9],
];

/** The map's sources, credited in its attribution control. */
export const MAP_ATTRIBUTION = 'Néptánc Tudástár · HistoGIS (CC BY 4.0) · Natural Earth · GeoNames';
