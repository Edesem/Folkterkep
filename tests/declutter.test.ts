import { describe, it, expect } from 'vitest';
import { declutter, type LabelBox } from '../src/lib/declutter';

const box = (id: string, x: number, y: number, priority: number, w = 50, h = 10): LabelBox => ({
  id,
  x,
  y,
  w,
  h,
  priority,
});

describe('declutter', () => {
  it('keeps labels that do not overlap', () => {
    expect(declutter([box('a', 0, 0, 1), box('b', 100, 0, 1)])).toEqual(new Set(['a', 'b']));
  });

  it('hides the lower-priority label of an overlapping pair', () => {
    expect(declutter([box('low', 10, 2, 1), box('high', 0, 0, 5)])).toEqual(new Set(['high']));
  });

  it('lets a label hidden by a stronger one free its space for others', () => {
    // b overlaps a (hidden), c overlaps only b: c stays because b is gone.
    const shown = declutter([box('a', 0, 0, 3), box('b', 40, 0, 2), box('c', 85, 0, 1)]);
    expect(shown).toEqual(new Set(['a', 'c']));
  });

  it('keeps a margin between labels', () => {
    expect(declutter([box('a', 0, 0, 2), box('b', 52, 0, 1)], 4)).toEqual(new Set(['a']));
  });
});
