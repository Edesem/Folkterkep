import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMPACT_QUERY, flyToPadding, framePadding, LAYOUT, sidebarInsets } from '../src/lib/layout';

const css = readFileSync('src/style.css', 'utf8');
/** Declarations of the first rule for `selector` (the wide-screen one; compact rules come later in a media query). */
const rule = (selector: string, source = css) => {
  const escaped = selector.replace(/[#.:()[\]]/g, (c) => `\\${c}`);
  const body = new RegExp(`(^|\\n)\\s*${escaped} \\{([^}]*)\\}`).exec(source)?.[2];
  if (body === undefined) throw new Error(`no ${selector} rule in style.css`);
  return body;
};
const compactCss = css.slice(css.indexOf(`@media ${COMPACT_QUERY}`));

describe('layout constants match style.css', () => {
  it('card sizes are CSS custom properties with the same values', () => {
    expect(rule(':root')).toContain(`--edge: ${LAYOUT.margin}px;`);
    expect(rule(':root')).toContain(`--sidebar-width: ${LAYOUT.sidebarWidth}px;`);
    expect(rule(':root')).toContain(`--panel-width: ${LAYOUT.panelWidth}px;`);
  });
  it('the sidebar and village panel use those properties', () => {
    expect(rule('#sidebar')).toContain('left: var(--edge);');
    expect(rule('#sidebar')).toContain('width: var(--sidebar-width);');
    expect(rule('#panel')).toContain('right: var(--edge);');
    expect(rule('#panel')).toContain('width: var(--panel-width);');
  });
  it('the village panel fits its content instead of always filling the screen height', () => {
    expect(rule('#panel')).not.toMatch(/(^|\s)bottom:/);
    expect(rule('#panel')).toContain('max-height:');
    expect(rule('#panel', compactCss)).toContain(
      `max-height: min(${LAYOUT.sheetHeight * 100}vh, 100vh - ${LAYOUT.compactCardHeight + 4 + LAYOUT.minVillageBand}px);`,
    );
    expect(rule('#panel', compactCss)).not.toMatch(/(^|\s)height:/);
  });
  it('the attribution sits beside the sidebar instead of under it', () => {
    expect(rule('.maplibregl-ctrl-bottom-left')).toContain('left: calc(var(--edge) + var(--sidebar-width));');
  });
  it('the village panel stops above the zoom buttons (two 29px buttons in a 1px border)', () => {
    expect(rule(':root')).toContain('--zoom-height: 60px;');
    expect(rule('#panel')).toContain('max-height: calc(100vh - 3 * var(--edge) - var(--zoom-height));');
  });
  it('compact breakpoint', () => {
    expect(css).toContain(`@media ${COMPACT_QUERY} {`);
  });
});

describe('compact breakpoint', () => {
  it('above it, the sidebar and the village panel leave a usable strip of map between them', () => {
    const narrowestWide = LAYOUT.compactMaxWidth + 1;
    const covered = flyToPadding(false, 800).left + flyToPadding(false, 800).right;
    expect(narrowestWide - covered).toBeGreaterThanOrEqual(LAYOUT.minMapStrip);
  });
  it('tablets in portrait (768 to 834px wide) get the compact layout', () => {
    expect(LAYOUT.compactMaxWidth).toBeGreaterThanOrEqual(834);
  });
});

describe('map padding', () => {
  it('keeps pan limits clear of the sidebar: a left column on wide screens, the title card on compact ones', () => {
    expect(sidebarInsets(false)).toEqual({ left: 332 });
    expect(sidebarInsets(true)).toEqual({ top: LAYOUT.compactCardHeight });
  });
  it('frames villages beside the sidebar on wide screens and below the title card on compact ones', () => {
    expect(framePadding(false)).toEqual({ top: 60, bottom: 60, left: 340, right: 60 });
    expect(framePadding(true)).toEqual({ top: LAYOUT.compactCardHeight + 24, bottom: 60, left: 40, right: 40 });
  });
  it('flies to a village clear of the sidebar and the village panel it opens', () => {
    expect(flyToPadding(false, 800)).toEqual({ top: 0, bottom: 0, left: 332, right: 396 });
    expect(flyToPadding(true, 800)).toEqual({ top: LAYOUT.compactCardHeight + 4, bottom: 462, left: 0, right: 0 });
  });
  it('on a short compact screen (a phone in landscape) the village stays between the title card and the sheet', () => {
    const height = 390;
    const p = flyToPadding(true, height);
    expect(height - p.top - p.bottom).toBeGreaterThanOrEqual(LAYOUT.minVillageBand);
    expect(p.bottom).toBe(height - (LAYOUT.compactCardHeight + 4) - LAYOUT.minVillageBand);
  });
  it('never asks for negative padding, even on a very short screen', () => {
    expect(flyToPadding(true, 200).bottom).toBe(0);
  });
});
