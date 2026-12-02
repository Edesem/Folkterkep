/**
 * Layers for the pre-1918 Kingdom of Hungary (Lands of the Crown of Saint Stephen) from HistoGIS:
 *   kingdom           – the whole kingdom incl. Croatia-Slavonia (outer border)
 *   croatia-slavonia  – the autonomous Kingdom of Croatia-Slavonia (inner border)
 *   outside           – everything in the map bounds outside the kingdom (for dimming)
 */
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import type { Bounds } from '../../src/config';

interface Geom {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: unknown;
}
export type HistoricKind = 'kingdom' | 'croatia-slavonia' | 'outside';

const asMulti = (g: Geom): MultiPolygon => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as MultiPolygon;
const feature = (kind: HistoricKind, mp: MultiPolygon) => ({
  type: 'Feature' as const,
  properties: { kind },
  geometry: { type: 'MultiPolygon' as const, coordinates: mp },
});

/** Approximate area of a polygon's outer ring in km² (equirectangular, fine for a size threshold). */
function areaKm2(ring: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  const lat = ring[0][1] * (Math.PI / 180);
  return Math.abs(a / 2) * 111.32 * 111.32 * Math.cos(lat);
}

/** The two HistoGIS layers come from different source maps, so their shared edges leave slivers. */
const MIN_PART_KM2 = 50;
const dropSlivers = (mp: MultiPolygon): MultiPolygon =>
  mp.filter((poly) => areaKm2(poly[0] as [number, number][]) >= MIN_PART_KM2);

export function historicLayers(kingdom: Geom, hungaryProper: Geom, [[w, s], [e, n]]: Bounds) {
  const k = asMulti(kingdom);
  const frame: MultiPolygon = [
    [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ],
  ];
  return {
    type: 'FeatureCollection' as const,
    features: [
      feature('kingdom', k),
      feature('croatia-slavonia', dropSlivers(polygonClipping.difference(k, asMulti(hungaryProper)))),
      feature('outside', polygonClipping.difference(frame, k)),
    ],
  };
}
