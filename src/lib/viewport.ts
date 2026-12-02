import type { Bounds } from '../config';

/* Web Mercator, the projection the map is drawn in. */
const toX = (lon: number) => (lon * Math.PI) / 180;
const toY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const fromX = (x: number) => (x * 180) / Math.PI;
const fromY = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;

/** Screen space (px) covered by floating panels, e.g. the sidebar. */
export interface Insets {
  top?: number;
  left?: number;
}

/**
 * Pan limits for a `width`×`height` px viewport: the region plus `margin` (a fraction of its size
 * per side), fitted into the part of the screen not covered by `insets`, then grown to fill the
 * whole screen. The map keeps the view inside its pan limits, so using them as the view shows the
 * entire region fully zoomed out — beside a sidebar on desktop, below the title card on a phone —
 * while panning stays near the region.
 */
export function fitBoundsToViewport(
  [[w, s], [e, n]]: Bounds,
  width: number,
  height: number,
  margin: number,
  insets: Insets = {},
): Bounds {
  const top = insets.top ?? 0;
  const left = insets.left ?? 0;
  const freeW = Math.max(1, width - left);
  const freeH = Math.max(1, height - top);

  // Region with margin, in Mercator units.
  const rx0 = toX(w),
    rx1 = toX(e),
    ry0 = toY(s),
    ry1 = toY(n);
  const mxm = (rx1 - rx0) * margin,
    mym = (ry1 - ry0) * margin;
  const regionW = rx1 - rx0 + 2 * mxm;
  const regionH = ry1 - ry0 + 2 * mym;

  // Units per pixel so the region fits the free area, then centre it in that area.
  const upp = Math.max(regionW / freeW, regionH / freeH);
  const cx = (rx0 + rx1) / 2,
    cy = (ry0 + ry1) / 2;
  const x0 = cx - (left + freeW / 2) * upp; // free area's centre sits `left + freeW/2` px from the left edge
  const y1 = cy + (top + freeH / 2) * upp; // … and `top + freeH/2` px from the top edge
  return [
    [fromX(x0), fromY(y1 - height * upp)],
    [fromX(x0 + width * upp), fromY(y1)],
  ];
}
