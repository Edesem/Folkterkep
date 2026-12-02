import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/style.css', 'utf8');
/** Declarations of the rule(s) for `selector` in a stylesheet (selector lists allowed). */
const declarations = (selector: string, source = css) =>
  [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(^|\n)([^{}@]+)\{([^}]*)\}/g)]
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

describe('the open film dialog', () => {
  const archive = readFileSync('src/themes/archive.css', 'utf8');
  const kekfesto = readFileSync('src/themes/kekfesto.css', 'utf8');
  it.each([
    ['archive', archive],
    ['kekfesto', kekfesto],
  ])('centres the film and its record card against each other (%s)', (id, source) => {
    expect(declarations(`html[data-theme='${id}'] .player-frame`, source)).toContain('align-items: center');
  });
  it('does not push the film frame wider than its column (no layout border on it)', () => {
    expect(declarations("html[data-theme='archive'] .ratio", archive)).not.toMatch(/(^|\s)border:/);
  });
  it('has no punched hole on the Archive record card', () => {
    expect(archive).not.toContain('.record-card::after');
    expect(archive).not.toMatch(/punched hole/i);
  });
});

describe('the record card beside the film', () => {
  it('is not given a margin by an ID rule that the themes cannot override', () => {
    expect(declarations('#player-caption')).not.toMatch(/margin/);
  });
  it.each(['archive', 'kekfesto'])('keeps a clear gap from the film in %s', (id) => {
    const source = readFileSync(`src/themes/${id}.css`, 'utf8');
    const wide = declarations(`html[data-theme='${id}'] .record-card`, source.slice(0, source.indexOf('@media')));
    expect(px(wide.replace(/margin:\s*0 0 0 /, 'margin-left: '), 'margin-left')).toBeGreaterThanOrEqual(28);
  });
});

describe('the dialog padding is the same on both sides', () => {
  const sources = {
    archive: readFileSync('src/themes/archive.css', 'utf8'),
    kekfesto: readFileSync('src/themes/kekfesto.css', 'utf8'),
  };
  /** The outermost ring drawn round the film, as its box-shadow spread (px). */
  const ring = (decl: string) => Math.max(...[...decl.matchAll(/0 0 0 (\d+)px/g)].map((m) => Number(m[1])));
  it.each(['archive', 'kekfesto'] as const)('%s: the film frame is drawn exactly to the padding edge', (id) => {
    const src = sources[id];
    const wide = src.slice(0, src.indexOf('@media'));
    const film = declarations(`html[data-theme='${id}'] .ratio`, wide);
    expect(px(film, 'margin')).toBe(ring(film));
  });
  it.each(['archive', 'kekfesto'] as const)('%s: one padding value for all four sides, at least 24px', (id) => {
    const src = sources[id];
    const frame = declarations(`html[data-theme='${id}'] .player-frame`, src.slice(0, src.indexOf('@media')));
    expect(frame).toMatch(/(^|\s)padding: \d+px;/);
    expect(px(frame, 'padding')).toBeGreaterThanOrEqual(24);
  });
  it('archive: the compact film frame keeps the same rule', () => {
    const src = sources.archive;
    const film = declarations("html[data-theme='archive'] .ratio", src.slice(src.indexOf('@media')));
    expect(px(film, 'margin')).toBe(ring(film));
  });
});

describe('film-to-card gap matches the dialog edge gap', () => {
  it.each(['archive', 'kekfesto'])('%s: card margin equals the dialog padding', (id) => {
    const src = readFileSync(`src/themes/${id}.css`, 'utf8');
    const wide = src.slice(0, src.indexOf('@media'));
    const frame = declarations(`html[data-theme='${id}'] .player-frame`, wide);
    const card = declarations(`html[data-theme='${id}'] .record-card`, wide);
    expect(px(card.replace(/margin:\s*0 0 0 /, 'margin-left: '), 'margin-left')).toBe(px(frame, 'padding'));
  });
});
