import { describe, it, expect } from 'vitest';
import { fitBoundsToViewport } from '../src/lib/viewport';
import type { Bounds } from '../src/config';

const B: Bounds = [
  [13.9, 43.9],
  [27.4, 49.9],
];
// Web Mercator, so the aspect test matches what the map draws.
const mx = (lon: number) => (lon * Math.PI) / 180;
const my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const aspect = ([[w, s], [e, n]]: Bounds) => (mx(e) - mx(w)) / (my(n) - my(s));
const EPS = 1e-9; // degrees → Mercator → degrees round-off
const contains = (outer: Bounds, inner: Bounds) =>
  outer[0][0] <= inner[0][0] + EPS &&
  outer[0][1] <= inner[0][1] + EPS &&
  outer[1][0] >= inner[1][0] - EPS &&
  outer[1][1] >= inner[1][1] - EPS;

describe('fitBoundsToViewport', () => {
  it('on a tall phone screen, grows the bounds north and south so the full width fits', () => {
    const out = fitBoundsToViewport(B, 390, 844, 0);
    expect(contains(out, B)).toBe(true);
    expect(out[0][0]).toBeCloseTo(B[0][0]);
    expect(out[1][0]).toBeCloseTo(B[1][0]);
    expect(aspect(out)).toBeCloseTo(390 / 844, 5);
  });

  it('on a wide screen, grows the bounds east and west instead', () => {
    const out = fitBoundsToViewport(B, 2400, 800, 0);
    expect(out[0][1]).toBeCloseTo(B[0][1]);
    expect(out[1][1]).toBeCloseTo(B[1][1]);
    expect(aspect(out)).toBeCloseTo(3, 5);
  });

  it('adds a margin around the region for a little extra zoom-out', () => {
    const out = fitBoundsToViewport(B, 390, 844, 0.1);
    const tight = fitBoundsToViewport(B, 390, 844, 0);
    expect(contains(out, tight)).toBe(true);
    expect(out[1][0] - out[0][0]).toBeCloseTo((tight[1][0] - tight[0][0]) * 1.2, 5);
    expect(aspect(out)).toBeCloseTo(390 / 844, 5);
  });
});

describe('fitBoundsToViewport with a panel covering part of the screen', () => {
  // Pixel x of a longitude, given the bounds fill a `width`-px-wide screen.
  const px = ([[w], [e]]: Bounds, lon: number, width: number) => ((mx(lon) - mx(w)) / (mx(e) - mx(w))) * width;

  it('keeps the whole region to the right of a left sidebar', () => {
    const out = fitBoundsToViewport(B, 1440, 900, 0, { left: 340 });
    expect(px(out, B[0][0], 1440)).toBeGreaterThanOrEqual(340 - 1e-6);
    expect(px(out, B[1][0], 1440)).toBeLessThanOrEqual(1440 + 1e-6);
    expect(aspect(out)).toBeCloseTo(1440 / 900, 5);
  });

  it('keeps the whole region below a top panel (landscape phone)', () => {
    const out = fitBoundsToViewport(B, 844, 390, 0, { top: 160 });
    const py = (lat: number) => ((my(out[1][1]) - my(lat)) / (my(out[1][1]) - my(out[0][1]))) * 390;
    expect(py(B[1][1])).toBeGreaterThanOrEqual(160 - 1e-6);
    expect(py(B[0][1])).toBeLessThanOrEqual(390 + 1e-6);
  });
});
