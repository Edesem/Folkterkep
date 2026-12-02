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

/** The most the opening view zooms in on a portrait screen. */
const MAX_START_ZOOM_IN = 2;

/**
 * The opening view inside `limits` (the pan limits for a `width`×`height` px screen, part of it
 * covered by `insets`). On a portrait screen the wide region fills only a thin band, so zoom in by
 * the screen's height-to-width ratio (at most twice) around the centre of the free area, which stays
 * in place. Other screens open on the whole map. With a `region`, zoom in no further than keeps all of
 * it across the screen, so a phone never opens with part of the kingdom cut off at the sides.
 */
export function startBounds(
  limits: Bounds,
  width: number,
  height: number,
  insets: Insets = {},
  region?: Bounds,
): Bounds {
  let k = Math.min(MAX_START_ZOOM_IN, height / width);
  if (k <= 1) return limits;
  const top = insets.top ?? 0;
  const left = insets.left ?? 0;
  const [[w, s], [e, n]] = limits;
  const x0 = toX(w),
    x1 = toX(e),
    y0 = toY(s),
    y1 = toY(n);
  // The centre of the free area, in Mercator units.
  const fx = x0 + ((left + (width - left) / 2) / width) * (x1 - x0);
  const fy = y1 - ((top + (height - top) / 2) / height) * (y1 - y0);
  if (region) {
    const [rw, re] = [toX(region[0][0]), toX(region[1][0])];
    k = Math.max(1, Math.min(k, (fx - x0) / Math.max(fx - rw, 1e-12), (x1 - fx) / Math.max(re - fx, 1e-12)));
  }
  return [
    [fromX(fx - (fx - x0) / k), fromY(fy - (fy - y0) / k)],
    [fromX(fx + (x1 - fx) / k), fromY(fy + (y1 - fy) / k)],
  ];
}
