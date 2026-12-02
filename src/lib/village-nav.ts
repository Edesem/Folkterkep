import type { Bounds } from '../config';

interface Located {
  id: string;
  lon: number;
  lat: number;
}

/**
 * Keyboard stepping through the villages in view: the village after (`dir` 1) or before (-1) the
 * one with `currentId`, west to east (north first at the same longitude), wrapping at the ends.
 * Starts from an end when no village, or one out of view, is open; null when none is in view.
 */
export function stepVillageInView(
  villages: readonly Located[],
  [[w, s], [e, n]]: Bounds,
  currentId: string | null,
  dir: 1 | -1,
): string | null {
  const list = villages
    .filter((v) => v.lon >= w && v.lon <= e && v.lat >= s && v.lat <= n)
    .sort((a, b) => a.lon - b.lon || b.lat - a.lat);
  if (!list.length) return null;
  const i = list.findIndex((v) => v.id === currentId);
  if (i < 0) return list[dir === 1 ? 0 : list.length - 1].id;
  return list[(i + dir + list.length) % list.length].id;
}
