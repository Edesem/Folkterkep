/** Whether a place is in the part of the map the user can see. main.ts passes in the map and the cards. */
import type { Map as MapLibreMap } from 'maplibre-gl';

/** Whether `at` is on the map's screen area and not under one of `covers` (the sidebar or village panel as they are now). */
export function inOpenView(
  map: Pick<MapLibreMap, 'getContainer'> & { project(lngLat: [number, number]): { x: number; y: number } },
  at: { lon: number; lat: number },
  covers: HTMLElement[],
): boolean {
  const box = map.getContainer().getBoundingClientRect();
  const p = map.project([at.lon, at.lat]);
  const x = box.left + p.x;
  const y = box.top + p.y;
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
  return !covers.some((el) => {
    if (el.hidden) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
}
