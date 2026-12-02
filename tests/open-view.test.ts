// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { inOpenView } from '../src/open-view';

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top }) as DOMRect;
const box = (r: DOMRect, hidden = false) => {
  const el = document.createElement('div');
  el.hidden = hidden;
  el.getBoundingClientRect = () => r;
  return el;
};
// A 1000×800 map at the page origin that projects lon/lat straight to x/y.
const map = { getContainer: () => box(rect(0, 0, 1000, 800)), project: ([x, y]: [number, number]) => ({ x, y }) };

describe('inOpenView', () => {
  const sidebar = box(rect(0, 0, 300, 800));
  it('is true for a village on the map and clear of the cards', () => {
    expect(inOpenView(map, { lon: 500, lat: 400 }, [sidebar])).toBe(true);
  });
  it('is false off the map, or under a card that is showing', () => {
    expect(inOpenView(map, { lon: 1200, lat: 400 }, [sidebar])).toBe(false);
    expect(inOpenView(map, { lon: 100, lat: 400 }, [sidebar])).toBe(false);
    expect(inOpenView(map, { lon: 100, lat: 400 }, [box(rect(0, 0, 300, 800), true)])).toBe(true);
  });
});
