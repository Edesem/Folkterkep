// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPACT_QUERY, flyToPadding, sidebarInsets } from '../src/lib/layout';
import { cover, insets, isCompact, motionMs, visibleCards } from '../src/screen';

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

describe('visibleCards', () => {
  it('lists the sidebar and the village panel while they are shown, so map labels give way to them', () => {
    document.body.innerHTML = '<aside id="sidebar"></aside><aside id="panel" hidden></aside>';
    expect(visibleCards().map((el) => el.id)).toEqual(['sidebar']);
    document.getElementById('panel')!.hidden = false;
    expect(visibleCards().map((el) => el.id)).toEqual(['sidebar', 'panel']);
  });
});
