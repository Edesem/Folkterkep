// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPACT_QUERY, flyToPadding, sidebarInsets } from '../src/lib/layout';
import { cover, insets, isCompact, motionMs } from '../src/screen';

const media = (matching: string[]) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: matching.includes(q) }) as MediaQueryList);

describe('screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the compact layout from the shared media query', () => {
    media([COMPACT_QUERY]);
    expect(isCompact()).toBe(true);
    expect(insets()).toEqual(sidebarInsets(true, innerHeight, innerWidth));
    expect(cover()).toEqual(flyToPadding(true, innerHeight, innerWidth));
    media([]);
    expect(isCompact()).toBe(false);
  });

  it('drops animation when the user asks for reduced motion', () => {
    media([]);
    expect(motionMs(900)).toBe(900);
    media(['(prefers-reduced-motion: reduce)']);
    expect(motionMs(900)).toBe(0);
  });
});
