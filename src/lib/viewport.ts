import type { Bounds } from '../config';

/* Web Mercator, the projection the map is drawn in. */
const toX = (lon: number) => (lon * Math.PI) / 180;
const toY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const fromX = (x: number) => (x * 180) / Math.PI;
const fromY = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;

/**
 * Pan limits for a `width`×`height` px viewport: the region grown to the viewport's shape, plus
 * `margin` (a fraction of the region's size on each side). The map keeps the view inside its pan
 * limits, so limits shaped like the screen let the whole region fit when zoomed out — on a
 * portrait phone as well as a wide monitor — while panning stays near the region.
 */
export function fitBoundsToViewport([[w, s], [e, n]]: Bounds, width: number, height: number, margin: number): Bounds {
  let x0 = toX(w), x1 = toX(e), y0 = toY(s), y1 = toY(n);
  const target = width / height;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let dx = (x1 - x0) / 2, dy = (y1 - y0) / 2;
  if (dx / dy < target) dx = dy * target;
  else dy = dx / target;
  dx *= 1 + margin * 2;
  dy *= 1 + margin * 2;
  x0 = cx - dx; x1 = cx + dx; y0 = cy - dy; y1 = cy + dy;
  return [[fromX(x0), fromY(y0)], [fromX(x1), fromY(y1)]];
}
