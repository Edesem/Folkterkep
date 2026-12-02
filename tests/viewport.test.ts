import { describe, it, expect } from 'vitest';
import { fitBoundsToViewport, startBounds } from '../src/lib/viewport';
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

describe('startBounds', () => {
  const limits: Bounds = [
    [10, 40],
    [30, 50],
  ];
  const centre = (b: Bounds) => [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];

  it('keeps the whole map on a landscape or square screen', () => {
    expect(startBounds(limits, 1280, 800)).toEqual(limits);
    expect(startBounds(limits, 800, 800)).toEqual(limits);
  });

  it('zooms in on a portrait screen, so the region is not a thin band', () => {
    const b = startBounds(limits, 600, 900); // 1.5× taller than wide
    expect(b[1][0] - b[0][0]).toBeCloseTo(20 / 1.5, 6);
    expect(centre(b)[0]).toBeCloseTo(20, 6);
    expect(b[0][1]).toBeGreaterThan(40);
    expect(b[1][1]).toBeLessThan(50);
  });

  it('never zooms in so far that the region is cut off at the sides', () => {
    const region: Bounds = [
      [12, 42],
      [28, 48],
    ];
    const b = startBounds(limits, 390, 844, {}, region);
    expect(b[0][0]).toBeLessThanOrEqual(12 + EPS);
    expect(b[1][0]).toBeGreaterThanOrEqual(28 - EPS);
    // Still zoomed in a little: the region is narrower than the limits.
    expect(b[1][0] - b[0][0]).toBeLessThan(20);
  });

  it('zooms in at most twice on a tall phone', () => {
    const b = startBounds(limits, 390, 844);
    expect(b[1][0] - b[0][0]).toBeCloseTo(10, 6);
  });
});

describe('startBounds below a panel', () => {
  it('keeps the centre of the free area below the panel in place', () => {
    const limits: Bounds = [
      [10, 40],
      [30, 50],
    ];
    // A 300 px card on a 400×1000 screen: the free area's centre is 650 px down, 65% of the way.
    const toY = (l: number) => Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360));
    const yAt = (b: Bounds) => toY(b[1][1]) - 0.65 * (toY(b[1][1]) - toY(b[0][1]));
    const b = startBounds(limits, 400, 1000, { top: 300 });
    expect(yAt(b)).toBeCloseTo(yAt(limits), 9);
  });
});

describe('startBounds beside a sidebar', () => {
  it('keeps the centre of the free area right of the sidebar in place', () => {
    const limits: Bounds = [
      [10, 40],
      [30, 50],
    ];
    // A 424 px sidebar on a 1024×1366 tablet: the free area's centre is 724 px across, ~70.7%.
    const f = 724 / 1024;
    const xAt = (b: Bounds) => b[0][0] + f * (b[1][0] - b[0][0]);
    expect(xAt(startBounds(limits, 1024, 1366, { left: 424 }))).toBeCloseTo(xAt(limits), 9);
  });
});
