import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/style.css', 'utf8');
/** Declarations of the rule(s) for `selector` in a stylesheet (selector lists allowed). */
const declarations = (selector: string, source = css) =>
  [...source.matchAll(/(^|\n)([^{}@]+)\{([^}]*)\}/g)]
    .filter((m) => m[2].split(',').some((s) => s.trim() === selector))
    .map((m) => m[3])
    .join('\n');
const px = (decl: string, prop: string) => Number(new RegExp(`${prop}:\\s*([\\d.]+)px`).exec(decl)?.[1] ?? 0);

describe('tap targets', () => {
  it.each(['.seg button', '.legend-row.toggle', '.dialect', '.source'])(
    '%s is at least 24px high (WCAG 2.5.8)',
    (sel) => {
      expect(px(declarations(sel), 'min-height')).toBeGreaterThanOrEqual(24);
    },
  );
  it('are larger again on touch screens', () => {
    const touch = css.slice(css.indexOf('@media (pointer: coarse)'));
    expect(touch.length).toBeGreaterThan(0);
    for (const sel of ['.seg button', '.dialect', '.icon-btn'])
      expect(px(declarations(sel, touch), 'min-height')).toBeGreaterThanOrEqual(40);
  });
  it('keeps small text at 12px or more', () => {
    for (const sel of ['.source', '.stats', '.dance-body p', '.dialect-count'])
      expect(px(declarations(sel), 'font-size'), sel).toBeGreaterThanOrEqual(12);
    expect(px(declarations('.maplibregl-ctrl-attrib'), 'font-size')).toBeGreaterThanOrEqual(12);
  });
});
