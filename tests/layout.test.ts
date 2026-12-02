import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flyToPadding, framePadding, LAYOUT, PHONE_QUERY, sidebarInsets } from '../src/lib/layout';

const css = readFileSync('src/style.css', 'utf8');
/** Declarations of the first rule for `selector` (the desktop one; phone rules come later in a media query). */
const rule = (selector: string) => {
  const body = new RegExp(`(^|\\n)${selector.replace('#', '\\#')} \\{([^}]*)\\}`).exec(css)?.[2];
  if (body === undefined) throw new Error(`no ${selector} rule in style.css`);
  return body;
};
const phoneCss = css.slice(css.indexOf(`@media ${PHONE_QUERY}`));

describe('layout constants match style.css', () => {
  it('desktop sidebar: margin and width', () => {
    expect(rule('#sidebar')).toContain(`left: ${LAYOUT.margin}px;`);
    expect(rule('#sidebar')).toContain(`width: ${LAYOUT.sidebarWidth}px;`);
  });
  it('desktop village panel: margin and width', () => {
    expect(rule('#panel')).toContain(`right: ${LAYOUT.margin}px;`);
    expect(rule('#panel')).toContain(`width: ${LAYOUT.panelWidth}px;`);
  });
  it('phone breakpoint and phone panel height', () => {
    expect(css).toContain(`@media ${PHONE_QUERY} {`);
    expect(phoneCss).toContain(`height: ${LAYOUT.phonePanelHeight * 100}vh;`);
  });
});

describe('map padding', () => {
  it('keeps pan limits clear of the sidebar: a left column on desktop, the title card on phones', () => {
    expect(sidebarInsets(false)).toEqual({ left: 332 });
    expect(sidebarInsets(true)).toEqual({ top: 196 });
  });
  it('frames villages beside the sidebar on desktop', () => {
    expect(framePadding(false)).toEqual({ top: 60, bottom: 60, left: 340, right: 60 });
    expect(framePadding(true)).toEqual({ top: 60, bottom: 60, left: 40, right: 40 });
  });
  it('flies to a village clear of the sidebar and the village panel it opens', () => {
    expect(flyToPadding(false, 800)).toEqual({ top: 0, bottom: 0, left: 332, right: 396 });
    expect(flyToPadding(true, 800)).toEqual({ top: 200, bottom: 496, left: 0, right: 0 });
  });
});
