import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  COMPACT_QUERY,
  flyToPadding,
  framePadding,
  LAYOUT,
  SIDE_SHEET_QUERY,
  sidebarInsets,
  VILLAGE_ZOOM,
} from '../src/lib/layout';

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
  it('the village panel stops above the map buttons (whole kingdom, zoom in and out)', () => {
    // Three 30px buttons in two groups (whole kingdom; zoom in and out), with an edge between them.
    expect(rule(':root')).toContain('--zoom-height: calc(90px + var(--edge));');
    expect(rule('#panel')).toContain('max-height: calc(100vh - 3 * var(--edge) - var(--zoom-height));');
  });
  it('short landscape screens put the village panel in a side sheet beside a narrower title card', () => {
    expect(SIDE_SHEET_QUERY).toBe(
      `${COMPACT_QUERY} and (max-height: ${LAYOUT.sideSheetMaxHeight}px) and (orientation: landscape)`,
    );
    const sideCss = css.slice(css.indexOf(`@media ${SIDE_SHEET_QUERY} {`));
    expect(css).toContain(`@media ${SIDE_SHEET_QUERY} {`);
    expect(rule(':root', sideCss)).toContain(`--side-card-width: ${LAYOUT.sideCardWidth}px;`);
    expect(rule('#sidebar', sideCss)).toContain('width: var(--side-card-width);');
    expect(rule('#panel', sideCss)).toContain(
      'width: min(var(--panel-width), 100vw - 3 * var(--edge) - var(--side-card-width));',
    );
    expect(rule(':root', compactCss)).toContain(`--edge: ${LAYOUT.compactMargin}px;`);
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
    expect(flyToPadding(true, 800)).toEqual({ top: LAYOUT.compactCardHeight + 4, bottom: 456, left: 0, right: 0 });
  });
  it('on a short compact screen (a phone in landscape) the village stays between the title card and the sheet', () => {
    const height = 390;
    const p = flyToPadding(true, height);
    expect(height - p.top - p.bottom).toBeGreaterThanOrEqual(LAYOUT.minVillageBand);
    expect(p.bottom).toBe(height - (LAYOUT.compactCardHeight + 4) - LAYOUT.minVillageBand);
  });
  it('on a short landscape phone, flies to a village between the title card and the side sheet', () => {
    const side = LAYOUT.compactMargin + LAYOUT.sideCardWidth;
    expect(flyToPadding(true, 390, 844)).toEqual({ top: 0, bottom: 0, left: side, right: LAYOUT.panelWidth + 12 });
    // A narrower phone: the sheet takes what is left beside the title card.
    expect(flyToPadding(true, 375, 667).right).toBe(667 - 2 * LAYOUT.compactMargin - LAYOUT.sideCardWidth);
    // A tall screen keeps the bottom sheet, in either orientation.
    expect(flyToPadding(true, 600, 900).bottom).toBeGreaterThan(0);
    expect(flyToPadding(true, 390, 380).left).toBe(0);
  });
  it('on a short landscape phone, keeps pan limits and framing clear of the title-card column', () => {
    const side = LAYOUT.compactMargin + LAYOUT.sideCardWidth;
    expect(sidebarInsets(true, 390, 844)).toEqual({ left: side });
    expect(framePadding(true, 390, 844)).toEqual({ top: 40, bottom: 40, left: side + 8, right: 40 });
    // Portrait phones keep the title card across the top.
    expect(sidebarInsets(true, 844, 390)).toEqual({ top: LAYOUT.compactCardHeight });
  });
  it('never asks for negative padding, even on a very short screen', () => {
    expect(flyToPadding(true, 200).bottom).toBe(0);
  });
});

describe('VILLAGE_ZOOM', () => {
  it('opens a searched village close enough to read its neighbours, not so close the region is lost', () => {
    expect(VILLAGE_ZOOM).toBe(8);
  });
});

describe('the filter column order', () => {
  const html = readFileSync('index.html', 'utf8');
  const at = (s: string) => {
    const i = html.indexOf(s);
    if (i < 0) throw new Error(`${s} not in index.html`);
    return i;
  };
  it('puts the dance dialects first, then sound, then the map layers legend', () => {
    expect(at('id="dialects"')).toBeLessThan(at('class="sound-filter"'));
    expect(at('class="sound-filter"')).toBeLessThan(at('class="layers"'));
  });
  it('folds the legend into a closed "Map layers" section', () => {
    expect(html).toMatch(
      /<details class="layers">\s*<summary><h2 data-i18n="layersLabel">Térképrétegek<\/h2><\/summary>/,
    );
    expect(html.slice(at('class="layers"'))).toMatch(/^[^>]*>\s*<summary>[\s\S]*?<div class="legend"/);
  });
});

describe('the Map layers section', () => {
  const html = readFileSync('index.html', 'utf8');
  const layers = html.slice(html.indexOf('<details class="layers">'), html.indexOf('</details>'));
  it('keeps the layer toggles apart from the key, each under its own label', () => {
    expect(layers).toContain('data-i18n="layersToggles"');
    expect(layers).toContain('data-i18n="mapKey"');
    const toggles = layers.slice(layers.indexOf('data-i18n="layersToggles"'), layers.indexOf('data-i18n="mapKey"'));
    const key = layers.slice(layers.indexOf('data-i18n="mapKey"'));
    expect(toggles).toContain('id="historic-toggle"');
    expect(toggles).toContain('id="regions-toggle"');
    expect(key).not.toContain('type="checkbox"');
    expect(key).toContain('key-village');
  });
});

describe('credits and the filters toggle on a wide screen', () => {
  it('credits the sources once, in the sidebar: the map attribution shows only on a phone', () => {
    expect(css).toMatch(
      /@media \(min-width: 961px\) \{\s*\.maplibregl-ctrl-bottom-left \.maplibregl-ctrl-attrib \{\s*display: none;/,
    );
  });
  it('names the filters toggle on every screen, not only on a phone', () => {
    expect(rule('.toggle-label')).not.toContain('display: none;');
    // It is also an .icon-btn (32px wide): the label needs the width to follow it.
    expect(rule('#sidebar-toggle')).toContain('width: auto;');
  });
});
