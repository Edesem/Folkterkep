import { describe, it, expect } from 'vitest';
import { stepVillageInView } from '../src/lib/village-nav';
import type { Bounds } from '../src/config';

const v = (id: string, lon: number, lat: number) => ({ id, lon, lat });
const view: Bounds = [
  [10, 40],
  [30, 50],
];
// Listed out of order; c lies outside the view.
const villages = [v('east', 25, 45), v('west', 12, 45), v('c', 35, 45), v('mid-n', 20, 48), v('mid-s', 20, 42)];

describe('stepVillageInView', () => {
  it('starts with the westernmost village in view, or the easternmost going back', () => {
    expect(stepVillageInView(villages, view, null, 1)).toBe('west');
    expect(stepVillageInView(villages, view, null, -1)).toBe('east');
  });

  it('steps west to east, north before south at the same longitude', () => {
    expect(stepVillageInView(villages, view, 'west', 1)).toBe('mid-n');
    expect(stepVillageInView(villages, view, 'mid-n', 1)).toBe('mid-s');
    expect(stepVillageInView(villages, view, 'mid-s', -1)).toBe('mid-n');
  });

  it('wraps around at either end', () => {
    expect(stepVillageInView(villages, view, 'east', 1)).toBe('west');
    expect(stepVillageInView(villages, view, 'west', -1)).toBe('east');
  });

  it('starts again from an end when the current village is out of view', () => {
    expect(stepVillageInView(villages, view, 'c', 1)).toBe('west');
  });

  it('gives null when no village is in view', () => {
    expect(stepVillageInView([v('c', 35, 45)], view, null, 1)).toBeNull();
  });
});
